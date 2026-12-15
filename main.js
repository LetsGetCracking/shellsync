const { app, BrowserWindow, ipcMain, dialog, shell, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { Client } = require('ssh2');
const { spawn } = require('child_process');

app.setName('ShellSync');

// v0.19.0: version comes from package.json via app.getVersion() so the
// UI can never show a stale hardcoded string. Prior to this the title
// bar was hardcoded to "v0.15.3" and had to be manually updated per
// release — which of course wasn't happening, causing months of user
// confusion about which version was actually installed.
ipcMain.handle('app:get-version', () => app.getVersion());

const sessions = new Map(); // sessionId -> { client, stream, sftp }

// --- Persistent storage --------------------------------------------------
const userDataPath = () => app.getPath('userData');
const settingsFile = () => path.join(userDataPath(), 'settings.json');
const sessionsFile = () => path.join(userDataPath(), 'sessions.json');
const sessionsBackup = () => path.join(userDataPath(), 'sessions.pre-upgrade-backup.json');
const rdpLogFile = () => path.join(userDataPath(), 'rdp-log.jsonl');
// v0.19.0: audit log for SSH connections. Same format as the RDP log,
// separate file so admins doing "who connected to what" queries can distinguish.
const sshLogFile = () => path.join(userDataPath(), 'ssh-log.jsonl');

// v0.19.26: SSH key manager. Keys live in a dedicated folder under
// userDataPath, isolated from the user's personal ~/.ssh/ so other tools
// don't accidentally pick them up. Private keys are stored as PKCS8 PEM
// (ssh2-compatible) and public keys in OpenSSH wire format
// (`ssh-ed25519 <base64> <comment>`), ready to paste into authorized_keys.
const keysDir = () => path.join(userDataPath(), 'keys');
function ensureKeysDir() {
  try { fs.mkdirSync(keysDir(), { recursive: true }); } catch {}
}
// Legal-ish filename: letters, numbers, dot, underscore, hyphen. Reject
// anything else so a crafted name can't traverse out of keysDir.
function safeKeyName(name) {
  const s = String(name || '').trim();
  if (!s || s.length > 64) return null;
  if (!/^[A-Za-z0-9._-]+$/.test(s)) return null;
  if (s.startsWith('.')) return null;
  return s;
}
// Compute the OpenSSH-format SHA256 fingerprint of a parsed ssh2 key.
// Output looks like `SHA256:AbC123...` matching `ssh-keygen -lf`.
function sshKeyFingerprint(parsed) {
  try {
    const publicSSH = parsed.getPublicSSH();
    const hash = crypto.createHash('sha256').update(publicSSH).digest('base64');
    // OpenSSH strips trailing '=' padding in the fingerprint display
    return 'SHA256:' + hash.replace(/=+$/, '');
  } catch { return null; }
}
// Convert a PKCS8 PEM ed25519 private key to its OpenSSH public-key line.
// Uses ssh2's parseKey — same parser the connection code uses, so if a key
// imports successfully here it will also connect successfully.
function publicLineFromPrivate(pemBuffer, comment) {
  const { utils: { parseKey } } = require('ssh2');
  const parsed = parseKey(pemBuffer);
  if (parsed instanceof Error) throw parsed;
  const type = parsed.type; // e.g. 'ssh-ed25519', 'ssh-rsa'
  const publicB64 = parsed.getPublicSSH().toString('base64');
  const c = String(comment || '').trim().replace(/[\r\n]/g, ' ');
  return c ? `${type} ${publicB64} ${c}` : `${type} ${publicB64}`;
}

// Async events (SSH data, close, SFTP progress) can fire after the window
// has already been destroyed during app shutdown — the network teardown
// itself takes a moment even after the window is gone. Sending IPC to a
// destroyed webContents throws "Object has been destroyed" as an uncaught
// exception, which Electron surfaces as its default crash dialog on quit.
// This wrapper makes every such send a no-op once there's no one left to
// receive it, instead of crashing.
function safeSend(wc, channel, ...args) {
  try {
    if (wc && !wc.isDestroyed()) wc.send(channel, ...args);
  } catch { /* window was destroyed between the check and the send — ignore */ }
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { return fallback; }
}
function writeJson(file, data) {
  // Atomic write: serialize to a sibling temp file first, then rename over
  // the target. NTFS `rename` is atomic — either the old file is intact or
  // the new file is complete, never a half-written mess. A power loss or
  // crash mid-write can no longer corrupt settings.json, sessions.json, or
  // known_hosts.json.
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp-' + process.pid + '-' + Date.now();
  try {
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, file);
  } catch (err) {
    // Best-effort cleanup — if rename failed, remove the orphan tmp file
    try { fs.unlinkSync(tmp); } catch {}
    throw err;
  }
}

// --- App Login (simple launch gate) --------------------------------------
// Deliberately independent of session-password encryption. This is NOT a
// key-wrapping layer — it never touches passwordEnc, never holds a key that
// SSH connections depend on, and has exactly one job: block the renderer UI
// until the correct password is typed at launch. DPAPI-encrypted session
// passwords remain fully decryptable regardless of this feature's state,
// which is what makes it safe to enable/disable at any time with no risk of
// orphaned or unrecoverable data — the entire failure class from the earlier
// "master password" design (which DID mix these two concerns) is structurally
// impossible here because there is nothing to unwrap or lose.
const LOGIN_PBKDF2_ITERATIONS = 200_000;

function loginConfig() {
  const s = readJson(settingsFile(), {}) || {};
  return s.appLogin || null;
}
function saveLoginConfig(cfg) {
  const s = readJson(settingsFile(), {}) || {};
  s.appLogin = cfg;
  writeJson(settingsFile(), s);
}
function loginVerifierFor(password, saltB64) {
  const salt = Buffer.from(saltB64, 'base64');
  return crypto.pbkdf2Sync(password, salt, LOGIN_PBKDF2_ITERATIONS, 32, 'sha256');
}
function loginPasswordMatches(password, cfg) {
  if (!password) return false;
  const candidate = loginVerifierFor(password, cfg.salt);
  const stored = Buffer.from(cfg.verifier, 'base64');
  return candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored);
}

ipcMain.handle('login:status', () => {
  const cfg = loginConfig();
  return {
    enabled: !!(cfg && cfg.enabled),
    // v0.20.0: expose 2FA state so the login screen can show the code
    // field only when it's actually required.
    twoFactorEnabled: !!(cfg && cfg.enabled && cfg.twoFactor && cfg.twoFactor.enabled),
  };
});

ipcMain.handle('login:enable', (_e, { password }) => {
  if (!password || password.length < 4) {
    return { ok: false, error: 'Password must be at least 4 characters.' };
  }
  const existing = loginConfig();
  if (existing && existing.enabled) {
    return { ok: false, error: 'App Login is already enabled. Disable it first to change the password.' };
  }
  const salt = crypto.randomBytes(16);
  const verifier = loginVerifierFor(password, salt.toString('base64'));
  saveLoginConfig({ enabled: true, salt: salt.toString('base64'), verifier: verifier.toString('base64') });
  return { ok: true };
});

ipcMain.handle('login:disable', (_e, { password }) => {
  const cfg = loginConfig();
  if (!cfg || !cfg.enabled) return { ok: false, error: 'App Login is not enabled.' };
  if (!loginPasswordMatches(password, cfg)) return { ok: false, error: 'Incorrect password.' };
  saveLoginConfig({ enabled: false });
  return { ok: true };
});

// --- App Login rate limiting (v0.19.0) ---------------------------------
// Track failed login attempts and impose escalating delays. This prevents
// brute-force guessing of the App Login password if someone gets their hands
// on your unlocked machine. Delays reset after a successful login or after
// the process restarts (in-memory only — deliberately not persisted, so a
// legitimate user who forgets their password isn't locked out across
// restarts).
let loginFailedAttempts = 0;
let loginNextAttemptAllowed = 0;

function loginBackoffMs(attemptCount) {
  // 0-2 attempts: no delay. 3+: 2^(n-2) seconds, capped at 30s.
  // So: 3rd fail = 2s, 4th = 4s, 5th = 8s, 6th = 16s, 7th+ = 30s.
  if (attemptCount <= 2) return 0;
  return Math.min(30000, Math.pow(2, attemptCount - 2) * 1000);
}

ipcMain.handle('login:verify', async (_e, { password, code }) => {
  const cfg = loginConfig();
  if (!cfg || !cfg.enabled) return { ok: true }; // nothing to verify — not enabled

  // Are we in a backoff window from previous failures?
  const now = Date.now();
  if (now < loginNextAttemptAllowed) {
    const waitMs = loginNextAttemptAllowed - now;
    return { ok: false, error: `Too many failed attempts. Wait ${Math.ceil(waitMs / 1000)}s.` };
  }

  if (!loginPasswordMatches(password, cfg)) {
    loginFailedAttempts++;
    const backoff = loginBackoffMs(loginFailedAttempts);
    if (backoff > 0) loginNextAttemptAllowed = Date.now() + backoff;
    return {
      ok: false,
      error: backoff > 0
        ? `Incorrect password. Wait ${Math.ceil(backoff / 1000)}s before trying again.`
        : 'Incorrect password.',
    };
  }

  // v0.20.0: 2FA — if enabled, the 6-digit code must also verify.
  // Password AND code are both required; neither alone is enough.
  if (cfg.twoFactor && cfg.twoFactor.enabled) {
    const secret = decryptTotpSecret(cfg.twoFactor.secretEnc);
    if (!secret) {
      // Can't decrypt the secret (DPAPI issue, cross-user access, etc.)
      // Fail closed — don't let the user in without 2FA when 2FA is set.
      return { ok: false, error: 'Two-factor secret could not be read on this machine. If you moved the settings file from another computer, disable App Login from the original machine and re-enable here.' };
    }
    if (!code || !/^\d{6}$/.test(String(code).trim())) {
      // Count this as a failed attempt too
      loginFailedAttempts++;
      const backoff = loginBackoffMs(loginFailedAttempts);
      if (backoff > 0) loginNextAttemptAllowed = Date.now() + backoff;
      return { ok: false, error: 'Enter the 6-digit code from your authenticator app.' };
    }
    if (!verifyTotp(secret, String(code).trim())) {
      loginFailedAttempts++;
      const backoff = loginBackoffMs(loginFailedAttempts);
      if (backoff > 0) loginNextAttemptAllowed = Date.now() + backoff;
      return {
        ok: false,
        error: backoff > 0
          ? `Incorrect 2FA code. Wait ${Math.ceil(backoff / 1000)}s before trying again.`
          : 'Incorrect 2FA code.',
      };
    }
  }

  // Success — reset the counter
  loginFailedAttempts = 0;
  loginNextAttemptAllowed = 0;
  return { ok: true };
});

// --- Two-factor authentication (v0.20.0) ---------------------------------
// TOTP (RFC 6238, same algorithm Google Authenticator and Authy use):
//   secret: 20 random bytes, shown as base32
//   code:   HMAC-SHA1(secret, floor(now/30)) truncated to 6 digits
//   verify: compare against now, now-30, now+30 for ±30s clock drift
// The secret is stored DPAPI-encrypted alongside the App Login password
// hash in settings.json, same security envelope as session passwords.
// Shown to the user ONLY during setup, never recoverable afterwards.

const TOTP_BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function totpBase32Encode(buffer) {
  let bits = 0, value = 0, output = '';
  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += TOTP_BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += TOTP_BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

function totpBase32Decode(str) {
  const cleaned = String(str || '').toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  if (!cleaned) throw new Error('Empty TOTP secret.');
  const out = [];
  let bits = 0, value = 0;
  for (const c of cleaned) {
    const idx = TOTP_BASE32_ALPHABET.indexOf(c);
    if (idx < 0) throw new Error('Invalid character in TOTP secret: ' + c);
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateTotpSecret() {
  return totpBase32Encode(crypto.randomBytes(20));
}

function totpHotp(secretBuf, counter) {
  const counterBuf = Buffer.alloc(8);
  // Node's Buffer.writeBigUInt64BE needs BigInt
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', secretBuf).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[offset] & 0x7f) << 24) |
               ((hmac[offset + 1] & 0xff) << 16) |
               ((hmac[offset + 2] & 0xff) << 8) |
               (hmac[offset + 3] & 0xff);
  return (code % 1000000).toString().padStart(6, '0');
}

function totpNow(secretBase32, timeSec = Math.floor(Date.now() / 1000)) {
  const secretBuf = totpBase32Decode(secretBase32);
  return totpHotp(secretBuf, Math.floor(timeSec / 30));
}

// Verify a code against the current time, allowing ±1 window (30s each side)
// for clock drift between the user's phone and the local machine.
function verifyTotp(secretBase32, code) {
  const now = Math.floor(Date.now() / 1000);
  for (let drift = -1; drift <= 1; drift++) {
    try {
      if (totpNow(secretBase32, now + drift * 30) === code) return true;
    } catch { return false; }
  }
  return false;
}

function encryptTotpSecret(plain) {
  if (!safeStorage.isEncryptionAvailable()) return null;
  try { return safeStorage.encryptString(plain).toString('base64'); }
  catch { return null; }
}
function decryptTotpSecret(b64) {
  if (!b64) return null;
  try { return safeStorage.decryptString(Buffer.from(b64, 'base64')); }
  catch { return null; }
}

// Build the standard otpauth:// URL that authenticator apps consume when
// scanning a QR. The label (ShellSync:user@host) gives the user something
// readable in their authenticator, so they can tell which entry is which
// if they add several ShellSync installs.
function buildOtpauthUrl(secretBase32, accountLabel) {
  const label = encodeURIComponent('ShellSync:' + (accountLabel || 'this-machine'));
  const params = new URLSearchParams({
    secret: secretBase32,
    issuer: 'ShellSync',
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

// Render a QR code as an SVG string from an otpauth URL.
// Lazy-loaded so the `qrcode` dependency isn't required if 2FA is never used.
async function qrCodeSvg(otpauthUrl) {
  const QRCode = require('qrcode');
  return QRCode.toString(otpauthUrl, { type: 'svg', margin: 1, width: 240 });
}

// IPC: current 2FA state
ipcMain.handle('twoFactor:status', () => {
  const cfg = loginConfig();
  return { enabled: !!(cfg && cfg.twoFactor && cfg.twoFactor.enabled) };
});

// IPC: generate a fresh TOTP secret + QR code for display during setup.
// Does NOT store anything — the user must call twoFactor:enable with a
// valid code to prove their authenticator has the secret, THEN we store.
ipcMain.handle('twoFactor:prepareNew', async (_e, { accountLabel }) => {
  try {
    const secret = generateTotpSecret();
    const url = buildOtpauthUrl(secret, accountLabel);
    const svg = await qrCodeSvg(url);
    return { ok: true, secret, otpauthUrl: url, qrSvg: svg };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// IPC: prepare a QR for an EXISTING secret (the "second computer" flow).
// Same output as prepareNew but uses the secret the user supplied.
ipcMain.handle('twoFactor:prepareExisting', async (_e, { secret, accountLabel }) => {
  try {
    const cleaned = String(secret || '').toUpperCase().replace(/\s+/g, '');
    // Validate it's a decodable base32 string of reasonable length
    totpBase32Decode(cleaned);
    if (cleaned.length < 16) return { ok: false, error: 'Secret looks too short. Standard TOTP secrets are 26–32 base32 characters.' };
    const url = buildOtpauthUrl(cleaned, accountLabel);
    const svg = await qrCodeSvg(url);
    return { ok: true, secret: cleaned, otpauthUrl: url, qrSvg: svg };
  } catch (e) {
    return { ok: false, error: 'Invalid secret: ' + e.message };
  }
});

// IPC: commit 2FA. The user provides the secret they just saw/typed AND a
// current 6-digit code from their authenticator, which proves they actually
// finished scanning before we store the secret.
ipcMain.handle('twoFactor:enable', (_e, { password, secret, code }) => {
  const cfg = loginConfig();
  if (!cfg || !cfg.enabled) return { ok: false, error: 'Enable App Login first.' };
  if (!loginPasswordMatches(password, cfg)) return { ok: false, error: 'Incorrect App Login password.' };
  const cleanedSecret = String(secret || '').toUpperCase().replace(/\s+/g, '');
  try { totpBase32Decode(cleanedSecret); }
  catch (e) { return { ok: false, error: 'Invalid secret: ' + e.message }; }
  if (!code || !verifyTotp(cleanedSecret, String(code).trim())) {
    return { ok: false, error: 'That code does not match. Make sure your authenticator app shows the current code and try again.' };
  }
  const enc = encryptTotpSecret(cleanedSecret);
  if (!enc) return { ok: false, error: 'Could not encrypt the 2FA secret (DPAPI unavailable).' };
  cfg.twoFactor = { enabled: true, secretEnc: enc };
  saveLoginConfig(cfg);
  return { ok: true };
});

// IPC: disable 2FA. Requires password + current 2FA code (so a thief can't
// turn it off with the password alone).
ipcMain.handle('twoFactor:disable', (_e, { password, code }) => {
  const cfg = loginConfig();
  if (!cfg || !cfg.enabled) return { ok: false, error: 'App Login is not enabled.' };
  if (!cfg.twoFactor || !cfg.twoFactor.enabled) return { ok: false, error: '2FA is not enabled.' };
  if (!loginPasswordMatches(password, cfg)) return { ok: false, error: 'Incorrect App Login password.' };
  const secret = decryptTotpSecret(cfg.twoFactor.secretEnc);
  if (!secret) return { ok: false, error: 'Could not decrypt the 2FA secret on this machine.' };
  if (!code || !verifyTotp(secret, String(code).trim())) {
    return { ok: false, error: 'Incorrect 2FA code.' };
  }
  delete cfg.twoFactor;
  saveLoginConfig(cfg);
  return { ok: true };
});

// --- Session storage (encrypted) ----------------------------------------
// v2 file format:
//   { "version": 2, "sessions": [ { id, name, folder, host, port, username,
//     passwordEnc?: base64, keyPath, tags, lastConnected }, ... ] }
//
// v1 (legacy) format was a top-level array with `password` as plain text.
//
// Passwords are encrypted with Windows DPAPI (Electron safeStorage) only.
// [Removed: an earlier "master password" app-lock layer that additionally
// wrapped passwords with a passphrase-derived key. It caused more problems
// than it solved, so it was removed. DPAPI-only encryption remains.]

let sessionStore = null;         // in-memory canonical store, ALWAYS in v2 shape
let migrationPending = false;    // true when v1 with plaintext passwords is detected

function encryptPassword(plain) {
  if (!plain) return null;
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('OS encryption (DPAPI) is unavailable. Cannot store password securely.');
  }
  return safeStorage.encryptString(plain).toString('base64');
}
function decryptPassword(enc) {
  if (!enc) return null;
  try { return safeStorage.decryptString(Buffer.from(enc, 'base64')); }
  catch { return null; }
}

// Load from disk, detect old format, hold in memory
function loadSessionStore() {
  const raw = readJson(sessionsFile(), null);
  if (raw == null) { sessionStore = { version: 2, sessions: [] }; return; }
  if (Array.isArray(raw)) {
    // Legacy v1 — some entries may have plain-text password
    const hasPlain = raw.some(s => typeof s.password === 'string' && s.password.length > 0);
    sessionStore = { version: 1, sessions: raw };
    migrationPending = hasPlain;
    return;
  }
  if (raw && raw.version === 2 && Array.isArray(raw.sessions)) {
    sessionStore = raw;
    return;
  }
  // Unknown shape — bail to empty (don't overwrite the file until user acts)
  sessionStore = { version: 2, sessions: [] };
}
loadSessionStore();

// --- One-time cleanup: strip leftover master-password wrap flags --------
// Earlier versions could leave passwordEncMasterWrapped:true on sessions.
// That flag is no longer meaningful (the feature is removed) and any password
// encrypted under the old scheme can't be decrypted with plain DPAPI, so we
// clear those specific saved passwords once. The user re-enters them.
function cleanupLegacyMasterWrapFlags() {
  let healed = 0;
  sessionStore.sessions.forEach(s => {
    if (s.passwordEncMasterWrapped) {
      delete s.passwordEnc;
      delete s.passwordEncMasterWrapped;
      healed++;
    }
  });
  if (healed > 0) {
    persistSessions();
    console.log(`[ShellSync] Cleared ${healed} leftover master-password-wrapped session password(s) after feature removal.`);
  }
  return healed;
}
const orphanHealResult = cleanupLegacyMasterWrapFlags();

// Persist current store
function persistSessions() {
  // Never persist the legacy v1 shape past this point; always write v2
  const toWrite = { version: 2, sessions: sessionStore.sessions.map(stripPlaintext) };
  writeJson(sessionsFile(), toWrite);
}
function stripPlaintext(s) {
  const clone = { ...s };
  delete clone.password;          // never persist plaintext
  delete clone.newPassword;       // renderer intent field, not for disk
  delete clone.clearPassword;     // renderer intent field, not for disk
  // v0.19.34: same treatment for the per-session sudo password
  delete clone.sudoPassword;
  delete clone.newSudoPassword;
  delete clone.clearSudoPassword;
  delete clone._encryptionFailed; // transient flag from the sessions:set path;
                                  // if we kept it, the user would see the
                                  // "encryption failed" toast on every save
                                  // forever, even after fixing the underlying
                                  // DPAPI issue.
  return clone;
}

// Return a renderer-safe view: NO passwords, just hasPassword / hasSudoPassword booleans
function rendererView() {
  return sessionStore.sessions.map(s => {
    const view = { ...s };
    delete view.password;
    delete view.passwordEnc;
    delete view.sudoPassword;
    delete view.sudoPasswordEnc;
    view.hasPassword = !!s.passwordEnc || !!(sessionStore.version === 1 && s.password);
    // v0.19.34: companion flag for the sudo password
    view.hasSudoPassword = !!s.sudoPasswordEnc;
    view.useAgent = !!s.useAgent;
    return view;
  });
}

// --- Window --------------------------------------------------------------
function createWindow() {
  const win = new BrowserWindow({
    width: 1500, height: 860,
    minWidth: 1100, minHeight: 640,
    backgroundColor: '#06090F',
    frame: false,
    titleBarStyle: 'hidden',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.on('maximize', () => win.webContents.send('window:state', { maximized: true }));
  win.on('unmaximize', () => win.webContents.send('window:state', { maximized: false }));

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  for (const s of sessions.values()) { try { s.client.end(); } catch {} }
  if (process.platform !== 'darwin') app.quit();
});

// --- Auto-updater (v0.19.19) --------------------------------------------
// Uses electron-updater against the GitHub Releases provider configured in
// package.json's build.publish block. On launch, if the user hasn't opted
// out via settings.autoCheckUpdates=false, we check once and let the
// renderer know via IPC events. Download is automatic, install is NOT —
// the user clicks a toast button to restart and apply.
//
// Dev mode (not packaged) skips everything — autoUpdater needs a signed
// app package and update manifest, neither exists during `npm start`.
let _autoUpdater = null;
function getAutoUpdater() {
  if (_autoUpdater) return _autoUpdater;
  try {
    _autoUpdater = require('electron-updater').autoUpdater;
    // Don't let it auto-download without us knowing; we want to let the
    // renderer decide via setting whether to proceed.
    _autoUpdater.autoDownload = true;       // download in background
    _autoUpdater.autoInstallOnAppQuit = false; // but user must click Restart
    _autoUpdater.allowPrerelease = false;
    _autoUpdater.logger = console;
    return _autoUpdater;
  } catch (e) {
    console.warn('[AutoUpdate] electron-updater not available:', e.message);
    return null;
  }
}

function broadcastToRenderer(channel, payload) {
  for (const w of BrowserWindow.getAllWindows()) {
    try { if (!w.isDestroyed()) w.webContents.send(channel, payload); } catch {}
  }
}

function setupAutoUpdater() {
  if (!app.isPackaged) {
    console.log('[AutoUpdate] Skipped — running unpackaged (dev mode)');
    return;
  }
  const au = getAutoUpdater();
  if (!au) return;

  au.on('checking-for-update', () => broadcastToRenderer('updater:checking'));
  au.on('update-available', (info) => broadcastToRenderer('updater:available', {
    version: info.version,
    releaseDate: info.releaseDate,
    releaseName: info.releaseName || null,
  }));
  au.on('update-not-available', (info) => broadcastToRenderer('updater:not-available', {
    currentVersion: app.getVersion(),
    latestChecked: info && info.version,
  }));
  au.on('download-progress', (p) => broadcastToRenderer('updater:progress', {
    percent: Math.round(p.percent || 0),
    bytesPerSecond: p.bytesPerSecond,
    transferred: p.transferred,
    total: p.total,
  }));
  au.on('update-downloaded', (info) => broadcastToRenderer('updater:downloaded', {
    version: info.version,
    releaseDate: info.releaseDate,
  }));
  au.on('error', (err) => broadcastToRenderer('updater:error', {
    message: (err && err.message) || String(err),
  }));

  // Initial check — wait a few seconds so the window is fully up and
  // the user doesn't see update toasts before the main UI renders.
  setTimeout(() => {
    const cfg = readJson(settingsFile(), {}) || {};
    if (cfg.autoCheckUpdates === false) {
      console.log('[AutoUpdate] Skipped — user disabled check in Settings');
      return;
    }
    // Pass the skipped version so we can suppress the "available" event
    // for a version the user explicitly dismissed.
    au._shellsyncSkippedVersion = cfg.skippedVersion || '';
    au.checkForUpdates().catch((err) => {
      console.warn('[AutoUpdate] Initial check failed:', err.message);
    });
  }, 4000);
}

// IPC: manual check (triggered by a "Check for updates" button in Settings)
ipcMain.handle('updater:check', async () => {
  if (!app.isPackaged) return { ok: false, error: 'Dev mode — auto-update disabled' };
  const au = getAutoUpdater();
  if (!au) return { ok: false, error: 'Updater module not available' };
  try {
    const r = await au.checkForUpdates();
    return { ok: true, updateInfo: r && r.updateInfo ? {
      version: r.updateInfo.version,
      releaseDate: r.updateInfo.releaseDate,
    } : null };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// IPC: quit and install downloaded update
ipcMain.handle('updater:install', () => {
  const au = getAutoUpdater();
  if (!au) return { ok: false, error: 'Updater module not available' };
  // isSilent=false, isForceRunAfter=true — show the normal installer UI
  // and relaunch ShellSync after it completes.
  try {
    au.quitAndInstall(false, true);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// IPC: persist "skip this version" so startup checks don't nag again
ipcMain.handle('updater:skipVersion', (_e, { version }) => {
  const s = readJson(settingsFile(), {}) || {};
  s.skippedVersion = String(version || '');
  writeJson(settingsFile(), s);
  return { ok: true };
});

// IPC: expose current running version + packaged state for the Settings UI
ipcMain.handle('updater:status', () => ({
  currentVersion: app.getVersion(),
  packaged: app.isPackaged,
}));

// Kick off the updater once the window is ready
app.whenReady().then(setupAutoUpdater);

// --- IPC: settings & saved sessions -------------------------------------
ipcMain.handle('settings:get', () => readJson(settingsFile(), null));
ipcMain.handle('settings:set', (_e, data) => {
  // appLogin is owned entirely by the main-process login handlers — the
  // renderer holds a cached copy that goes stale the moment login:enable or
  // login:disable is called (main writes new state to disk, but doesn't push
  // it back to the renderer's in-memory settings object). If we let the
  // renderer's `data` overwrite appLogin here, a Settings→Save right after
  // enabling would send the STALE {enabled:false} value and clobber the
  // freshly-saved credentials on disk.
  //
  // Fix: always drop appLogin from incoming renderer data, then merge the
  // rest onto whatever's on disk. Disk is authoritative for appLogin, full
  // stop. (v0.16.1 tried a softer "only preserve if data omits the key"
  // check but the renderer always sends the key, so that guard never fired.)
  const existing = readJson(settingsFile(), {}) || {};
  const incoming = { ...(data || {}) };
  delete incoming.appLogin;
  const merged = { ...existing, ...incoming };
  if (existing.appLogin) merged.appLogin = existing.appLogin;
  writeJson(settingsFile(), merged);
  return true;
});

// Renderer never sees passwords — just a hasPassword flag per session.
ipcMain.handle('sessions:get', () => rendererView());
ipcMain.handle('sessions:heal-status', () => ({ healed: orphanHealResult || 0 }));

// When renderer sends the full array back, each session may carry:
//   newPassword: string   — replace saved password (encrypt & store)
//   clearPassword: true   — wipe saved password
//   (neither)             — keep existing encrypted password unchanged
// Any session missing from the incoming list is deleted.
ipcMain.handle('sessions:set', (_e, incoming) => {
  if (!Array.isArray(incoming)) return false;
  const priorById = new Map(sessionStore.sessions.map(s => [s.id, s]));
  const encAvailable = safeStorage.isEncryptionAvailable();

  const next = incoming.map(inc => {
    const prior = priorById.get(inc.id);
    const merged = { ...(prior || {}), ...inc };
    // Determine password behavior
    if (inc.clearPassword) {
      delete merged.passwordEnc;
    } else if (typeof inc.newPassword === 'string') {
      if (inc.newPassword.length === 0) {
        delete merged.passwordEnc;
      } else if (encAvailable) {
        merged.passwordEnc = encryptPassword(inc.newPassword);
      } else {
        merged._encryptionFailed = true;
      }
    } else {
      // Neither new nor clear — preserve prior encrypted password
      if (prior && prior.passwordEnc) merged.passwordEnc = prior.passwordEnc;
    }
    // v0.19.34: parallel three-state routing for the sudo password
    if (inc.clearSudoPassword) {
      delete merged.sudoPasswordEnc;
    } else if (typeof inc.newSudoPassword === 'string') {
      if (inc.newSudoPassword.length === 0) {
        delete merged.sudoPasswordEnc;
      } else if (encAvailable) {
        merged.sudoPasswordEnc = encryptPassword(inc.newSudoPassword);
      } else {
        merged._encryptionFailed = true;
      }
    } else {
      if (prior && prior.sudoPasswordEnc) merged.sudoPasswordEnc = prior.sudoPasswordEnc;
    }
    return stripPlaintext(merged);
  });

  sessionStore = { version: 2, sessions: next };
  persistSessions();
  const failed = next.filter(s => s._encryptionFailed).map(s => s.name);
  return { ok: true, encryptionFailed: failed };
});

// Return the decrypted password for a specific session id (for edit dialog prefill only)
ipcMain.handle('sessions:get-password', (_e, id) => {
  const s = sessionStore.sessions.find(x => x.id === id);
  if (!s) return { ok: false, error: 'Not found' };
  // Legacy v1: password may still be plaintext
  if (sessionStore.version === 1 && typeof s.password === 'string') {
    return { ok: true, password: s.password };
  }
  if (!s.passwordEnc) return { ok: true, password: '' };
  const dec = decryptPassword(s.passwordEnc);
  if (dec == null) return { ok: false, error: 'Decryption failed' };
  return { ok: true, password: dec };
});

// v0.19.34: Return the decrypted SUDO password for a specific session id.
// Called from the renderer when a sudo prompt is detected in the terminal
// (if auto-fill is enabled for that session) or when the user manually
// triggers "send saved sudo password".
ipcMain.handle('sessions:get-sudo-password', (_e, id) => {
  const s = sessionStore.sessions.find(x => x.id === id);
  if (!s) return { ok: false, error: 'Not found' };
  if (!s.sudoPasswordEnc) return { ok: true, password: '' };
  const dec = decryptPassword(s.sudoPasswordEnc);
  if (dec == null) return { ok: false, error: 'Decryption failed' };
  return { ok: true, password: dec };
});

// Migration: report status and perform upgrade
ipcMain.handle('migration:status', () => {
  return {
    pending: migrationPending,
    encryptionAvailable: safeStorage.isEncryptionAvailable(),
    plainCount: sessionStore.sessions.filter(s => typeof s.password === 'string' && s.password.length > 0).length,
    total: sessionStore.sessions.length,
  };
});

ipcMain.handle('migration:run', () => {
  if (!safeStorage.isEncryptionAvailable()) {
    return { ok: false, error: 'OS encryption (safeStorage) is not available on this system.' };
  }
  try {
    // Back up the current file first
    if (fs.existsSync(sessionsFile())) {
      fs.copyFileSync(sessionsFile(), sessionsBackup());
    }
    // Encrypt any plaintext passwords, migrate to v2 shape
    sessionStore.sessions = sessionStore.sessions.map(s => {
      const clone = { ...s };
      if (typeof clone.password === 'string' && clone.password.length > 0) {
        clone.passwordEnc = encryptPassword(clone.password);
      }
      delete clone.password;
      return clone;
    });
    sessionStore.version = 2;
    persistSessions();
    migrationPending = false;
    return { ok: true, backupPath: sessionsBackup() };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// --- Known Hosts store (host-key verification) ---------------------------
// File format:
//   { "version": 1, "hosts": [
//     { hostname, port, keyType, keyFingerprint, keyRawBase64,
//       firstSeen: <ms>, source: "manual"|"imported" } ] }
const knownHostsFile = () => path.join(userDataPath(), 'known_hosts.json');
let knownHostsStore = null;
let khImportedFromOpenSSH = false;

function loadKnownHosts() {
  const raw = readJson(knownHostsFile(), null);
  if (raw && raw.version === 1 && Array.isArray(raw.hosts)) {
    knownHostsStore = raw;
  } else {
    knownHostsStore = { version: 1, hosts: [] };
  }
}
function persistKnownHosts() { writeJson(knownHostsFile(), knownHostsStore); }
loadKnownHosts();

// Parse an SSH2 host key buffer to (type, fingerprint)
function inspectHostKey(keyBuffer) {
  let keyType = 'unknown';
  try {
    if (keyBuffer.length >= 4) {
      const len = keyBuffer.readUInt32BE(0);
      if (keyBuffer.length >= 4 + len) {
        keyType = keyBuffer.subarray(4, 4 + len).toString('utf8');
      }
    }
  } catch {}
  const fingerprint = 'SHA256:' +
    crypto.createHash('sha256').update(keyBuffer).digest('base64').replace(/=+$/, '');
  const keyRawBase64 = keyBuffer.toString('base64');
  return { keyType, fingerprint, keyRawBase64 };
}

function findKnownHost(hostname, port) {
  return knownHostsStore.hosts.find(h =>
    h.hostname.toLowerCase() === (hostname || '').toLowerCase() && h.port === (port || 22));
}

function rememberHost(hostname, port, keyInfo, source) {
  // If entry exists, replace it (user is explicitly re-trusting)
  const idx = knownHostsStore.hosts.findIndex(h =>
    h.hostname.toLowerCase() === hostname.toLowerCase() && h.port === port);
  const entry = {
    hostname, port,
    keyType: keyInfo.keyType,
    keyFingerprint: keyInfo.fingerprint,
    keyRawBase64: keyInfo.keyRawBase64,
    firstSeen: idx >= 0 ? knownHostsStore.hosts[idx].firstSeen : Date.now(),
    source: source || 'manual',
  };
  if (idx >= 0) knownHostsStore.hosts[idx] = entry;
  else knownHostsStore.hosts.push(entry);
  persistKnownHosts();
}

// Import from OpenSSH-format known_hosts (~/.ssh/known_hosts)
// Skips hashed hosts (|1|…|…|), wildcards, and @cert-authority lines.
function importOpenSshKnownHosts() {
  const opensshFile = path.join(os.homedir(), '.ssh', 'known_hosts');
  if (!fs.existsSync(opensshFile)) return { imported: 0, skipped: 0, ok: true };
  let imported = 0, skipped = 0;
  try {
    const text = fs.readFileSync(opensshFile, 'utf8');
    text.split(/\r?\n/).forEach(rawLine => {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) return;
      // Skip cert-authority markers and options
      if (line.startsWith('@')) { skipped++; return; }
      const parts = line.split(/\s+/);
      if (parts.length < 3) { skipped++; return; }
      const hostSpec = parts[0];
      const keyType = parts[1];
      const keyB64 = parts[2];
      // Skip hashed & wildcards & negations
      if (hostSpec.startsWith('|') || hostSpec.includes('*') || hostSpec.includes('?')
          || hostSpec.includes('!')) { skipped++; return; }
      // Decode key and compute our SHA256 fingerprint
      let keyBuf;
      try { keyBuf = Buffer.from(keyB64, 'base64'); } catch { skipped++; return; }
      const info = { ...inspectHostKey(keyBuf), keyType }; // keep original OpenSSH type name
      // hostSpec may be "host,ip" or "[host]:port,[ip]:port" — split on commas
      hostSpec.split(',').forEach(spec => {
        const m = spec.match(/^\[?([^\]]+?)\]?(?::(\d+))?$/);
        if (!m) { skipped++; return; }
        const hostname = m[1];
        const port = m[2] ? parseInt(m[2], 10) : 22;
        // Only add if we don't already have it (don't override manual entries)
        if (!findKnownHost(hostname, port)) {
          rememberHost(hostname, port, info, 'imported');
          imported++;
        }
      });
    });
    return { imported, skipped, ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
}

// Auto-import once on first launch (tracked via a setting)
function autoImportOpenSshIfNeeded() {
  const s = readJson(settingsFile(), {}) || {};
  if (s.opensshImportDone) return null;
  const r = importOpenSshKnownHosts();
  s.opensshImportDone = true;
  writeJson(settingsFile(), s);
  if (r.imported > 0) khImportedFromOpenSSH = true;
  return r;
}
const opensshImportResult = autoImportOpenSshIfNeeded();

// --- IPC: known hosts ---------------------------------------------------
ipcMain.handle('knownhosts:list', () => knownHostsStore.hosts.map(h => ({
  hostname: h.hostname, port: h.port,
  keyType: h.keyType, keyFingerprint: h.keyFingerprint,
  firstSeen: h.firstSeen, source: h.source,
})));

ipcMain.handle('knownhosts:remove', (_e, { hostname, port }) => {
  const before = knownHostsStore.hosts.length;
  knownHostsStore.hosts = knownHostsStore.hosts.filter(h =>
    !(h.hostname.toLowerCase() === (hostname || '').toLowerCase() && h.port === (port || 22)));
  persistKnownHosts();
  return { ok: true, removed: before - knownHostsStore.hosts.length };
});

ipcMain.handle('knownhosts:remove-all', () => {
  const count = knownHostsStore.hosts.length;
  knownHostsStore.hosts = [];
  persistKnownHosts();
  return { ok: true, removed: count };
});

ipcMain.handle('knownhosts:import-openssh', () => importOpenSshKnownHosts());

ipcMain.handle('knownhosts:import-status', () => ({
  imported: !!(opensshImportResult && opensshImportResult.imported),
  count: opensshImportResult && opensshImportResult.imported || 0,
}));

// --- Host verify IPC (main ↔ renderer prompt bridge) --------------------
const pendingHostVerifies = new Map(); // promptId → resolve fn
let hostVerifyCounter = 0;

ipcMain.on('host-verify:respond', (_e, { promptId, accept, remember }) => {
  const resolve = pendingHostVerifies.get(promptId);
  if (resolve) {
    pendingHostVerifies.delete(promptId);
    resolve({ accept: !!accept, remember: !!remember });
  }
});

function askUserAboutHostKey(wc, promptData) {
  return new Promise((resolve) => {
    const promptId = 'hv-' + (++hostVerifyCounter);
    pendingHostVerifies.set(promptId, resolve);
    safeSend(wc, 'host-verify:prompt', { promptId, ...promptData });
  });
}

// --- IPC: SSH ------------------------------------------------------------
// If `savedSessionId` is provided, password is resolved from encrypted store.
// Otherwise `password` (from renderer) is used directly (ad-hoc connections).
// If `useAgent` is true, we skip password/key and use the platform's SSH agent.
// v0.19.25: Jump host (ProxyJump) support.
// Build an auth config for one SSH hop given a saved session's record plus
// optional overrides from the live connect request. Encapsulates the same
// "useAgent → pageant/openssh-agent → key → password" resolution the main
// handler used to do inline, so both the target hop AND a jump hop go
// through the same code path.
function buildHopConfig(stored, overrides, hopHost, hopPort, hopUser) {
  const useAgent = overrides.useAgent !== undefined
    ? !!overrides.useAgent
    : !!(stored && stored.useAgent);
  let password = overrides.password;
  if (!password && !useAgent && stored) {
    if (stored.passwordEnc) {
      const dec = decryptPassword(stored.passwordEnc);
      if (dec != null) password = dec;
    } else if (sessionStore.version === 1 && typeof stored.password === 'string') {
      password = stored.password; // legacy fallback until migration runs
    }
  }
  const keyPath = overrides.keyPath !== undefined
    ? overrides.keyPath
    : (stored ? stored.keyPath : null);
  let privateKey;
  if (keyPath) {
    try { privateKey = fs.readFileSync(keyPath); }
    catch (e) { throw new Error(`Key read failed (${hopHost}): ${e.message}`); }
  }
  const cfg = { host: hopHost, port: hopPort || 22, username: hopUser, readyTimeout: 15000 };
  if (useAgent) {
    const opensshPipe = '\\\\.\\pipe\\openssh-ssh-agent';
    try {
      cfg.agent = fs.existsSync(opensshPipe) ? opensshPipe : 'pageant';
    } catch { cfg.agent = 'pageant'; }
    cfg.agentForward = false;
  } else if (privateKey) {
    cfg.privateKey = privateKey;
  } else {
    cfg.password = password;
  }
  return cfg;
}

ipcMain.handle('ssh:connect', (event, { sessionId, savedSessionId, host, port, username, password, keyPath, useAgent, jumpSessionId, cols, rows }) => {
  return new Promise((resolve) => {
    let stored = null;
    if (savedSessionId) {
      stored = sessionStore.sessions.find(s => s.id === savedSessionId);
      // Pull useAgent from stored session if not explicitly passed
      if (stored && useAgent === undefined) useAgent = !!stored.useAgent;
      // v0.19.25: pull jumpSessionId from stored session if not passed
      if (stored && !jumpSessionId) jumpSessionId = stored.jumpSessionId || null;
    }
    if (savedSessionId && !password && !useAgent) {
      if (stored) {
        if (stored.passwordEnc) {
          const dec = decryptPassword(stored.passwordEnc);
          if (dec != null) password = dec;
        } else if (sessionStore.version === 1 && typeof stored.password === 'string') {
          password = stored.password; // legacy fallback until migration runs
        }
      }
    }

    // Read the private key BEFORE constructing the ssh2 Client. Previously
    // we created `client` first and then tried the file read — if that
    // threw (bad path, permission denied), we resolved with an error but
    // the newly-constructed client was already registered with ssh2's
    // internal maps and never had client.end() called on it, leaking the
    // instance. Doing the read first means a failed read simply returns
    // and no Client ever exists.
    let privateKey;
    if (keyPath) {
      try { privateKey = fs.readFileSync(keyPath); }
      catch (e) { resolve({ ok: false, error: `Key read failed: ${e.message}` }); return; }
    }
    const client = new Client();
    const wc = event.sender;

    // --- Host key verification (TOFU) -----------------------------------
    // hostVerifier receives the raw SSH2 host key buffer. Return true/false via callback.
    const hostVerifier = async (keyBuffer, cb) => {
      const info = inspectHostKey(keyBuffer);
      const existing = findKnownHost(host, port || 22);
      if (existing && existing.keyFingerprint === info.fingerprint) {
        // Perfect match — silent accept
        cb(true);
        return;
      }
      // Either unknown host (TOFU) or mismatch — prompt the user
      const promptData = {
        host, port: port || 22,
        keyType: info.keyType,
        fingerprint: info.fingerprint,
        isMismatch: !!existing,
        existingFingerprint: existing ? existing.keyFingerprint : null,
        existingFirstSeen: existing ? existing.firstSeen : null,
      };
      const decision = await askUserAboutHostKey(wc, promptData);
      if (decision.accept) {
        if (decision.remember) rememberHost(host, port || 22, info, 'manual');
        cb(true);
      } else {
        cb(false);
      }
    };

    client.on('ready', () => {
      // v0.19.0: audit log — record every successful SSH connection.
      // Best-effort; a failed log write never blocks a connect.
      try {
        const entry = {
          timestamp: new Date().toISOString(),
          sessionId,
          host,
          port: port || 22,
          username: username || '',
          auth: useAgent ? 'agent' : (privateKey ? 'key' : (password ? 'password' : 'none')),
        };
        fs.appendFileSync(sshLogFile(), JSON.stringify(entry) + '\n');
      } catch { /* audit log is best-effort */ }
      client.shell({ term: 'xterm-256color', cols: cols || 80, rows: rows || 24 }, (err, stream) => {
        if (err) { resolve({ ok: false, error: err.message }); return; }
        const entry = { client, stream, sftp: null };
        sessions.set(sessionId, entry);

        stream.on('data', (d) => safeSend(wc, `ssh:data:${sessionId}`, d.toString('utf8')));
        stream.stderr.on('data', (d) => safeSend(wc, `ssh:data:${sessionId}`, d.toString('utf8')));
        stream.on('close', () => {
          safeSend(wc, `ssh:close:${sessionId}`);
          try { client.end(); } catch {}
          sessions.delete(sessionId);
        });

        client.sftp((sftpErr, sftp) => {
          if (!sftpErr) { entry.sftp = sftp; safeSend(wc, `ssh:sftp-ready:${sessionId}`); }
          else safeSend(wc, `ssh:sftp-error:${sessionId}`, sftpErr.message);
        });

        resolve({ ok: true });
      });
    });

    client.on('error', (err) => resolve({ ok: false, error: err.message }));

    const cfg = { host, port: port || 22, username, readyTimeout: 15000, hostVerifier };
    if (useAgent) {
      // Try Windows OpenSSH agent (Win10+ built-in) first — most common on modern Windows.
      // If the named pipe exists, use it. Otherwise fall back to Pageant.
      const opensshPipe = '\\\\.\\pipe\\openssh-ssh-agent';
      try {
        if (fs.existsSync(opensshPipe)) {
          cfg.agent = opensshPipe;
        } else {
          // ssh2 treats the literal string 'pageant' as a hint to use Pageant on Windows
          cfg.agent = 'pageant';
        }
      } catch { cfg.agent = 'pageant'; }
      cfg.agentForward = false; // agent forwarding requires shell option too; keep off by default
    } else if (privateKey) {
      cfg.privateKey = privateKey;
    } else {
      cfg.password = password;
    }

    // v0.19.25: If this session is configured to go through a jump host,
    // connect to the jump first, then tunnel the target connection
    // through it via forwardOut. Both hops verify host keys individually.
    if (jumpSessionId) {
      const jumpStored = sessionStore.sessions.find(s => s.id === jumpSessionId);
      if (!jumpStored) {
        resolve({ ok: false, error: `Jump host session not found (id ${jumpSessionId}). Edit this session and pick a valid jump host.` });
        return;
      }
      if ((jumpStored.type || 'ssh') !== 'ssh') {
        resolve({ ok: false, error: 'Jump host must be an SSH session (not RDP).' });
        return;
      }
      let jumpCfg;
      try {
        jumpCfg = buildHopConfig(jumpStored, {}, jumpStored.host, jumpStored.port, jumpStored.username);
      } catch (e) {
        resolve({ ok: false, error: `Jump host config failed: ${e.message}` });
        return;
      }
      // Give the jump its own host-key verifier too, scoped to the jump host.
      jumpCfg.hostVerifier = async (keyBuffer, cb) => {
        const info = inspectHostKey(keyBuffer);
        const existing = findKnownHost(jumpStored.host, jumpStored.port || 22);
        if (existing && existing.keyFingerprint === info.fingerprint) { cb(true); return; }
        const decision = await askUserAboutHostKey(wc, {
          host: jumpStored.host, port: jumpStored.port || 22,
          keyType: info.keyType, fingerprint: info.fingerprint,
          isMismatch: !!existing,
          existingFingerprint: existing ? existing.keyFingerprint : null,
          existingFirstSeen: existing ? existing.firstSeen : null,
        });
        if (decision.accept) {
          if (decision.remember) rememberHost(jumpStored.host, jumpStored.port || 22, info, 'manual');
          cb(true);
        } else { cb(false); }
      };

      const jumpClient = new Client();
      let jumpEstablished = false;
      jumpClient.on('ready', () => {
        jumpEstablished = true;
        // Tunnel: open a channel on the jump client to (target host, target port)
        jumpClient.forwardOut('127.0.0.1', 0, host, port || 22, (ferr, stream) => {
          if (ferr) {
            try { jumpClient.end(); } catch {}
            resolve({ ok: false, error: `Jump forward failed: ${ferr.message}` });
            return;
          }
          // Hand the stream to the target client via the `sock` option. The
          // target client will do its own SSH handshake over that tunneled
          // socket, including its own host-key verification (cfg.hostVerifier
          // is still set to the target-scoped verifier above).
          cfg.sock = stream;
          try { client.connect(cfg); }
          catch (err) {
            try { jumpClient.end(); } catch {}
            resolve({ ok: false, error: err.message });
          }
        });
      });
      jumpClient.on('error', (err) => {
        if (!jumpEstablished) {
          resolve({ ok: false, error: `Jump host: ${err.message}` });
        }
      });
      // Close the jump client when the target client closes, so we don't
      // leak the bastion connection after the user disconnects.
      client.on('close', () => { try { jumpClient.end(); } catch {} });

      try { jumpClient.connect(jumpCfg); }
      catch (err) { resolve({ ok: false, error: `Jump host connect: ${err.message}` }); }
      return;
    }

    // No jump — direct connect
    try { client.connect(cfg); }
    catch (err) { resolve({ ok: false, error: err.message }); }
  });
});

ipcMain.on('ssh:write', (_e, { sessionId, data }) => {
  const s = sessions.get(sessionId); if (s) s.stream.write(data);
});
ipcMain.on('ssh:resize', (_e, { sessionId, cols, rows }) => {
  const s = sessions.get(sessionId); if (s) s.stream.setWindow(rows, cols);
});
ipcMain.on('ssh:disconnect', (_e, { sessionId }) => {
  const s = sessions.get(sessionId);
  if (s) { try { s.client.end(); } catch {} sessions.delete(sessionId); }
});

// --- IPC: Window controls (custom title bar) -----------------------------
ipcMain.on('window:minimize', (e) => BrowserWindow.fromWebContents(e.sender)?.minimize());
ipcMain.on('window:maximize-toggle', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (!w) return;
  if (w.isMaximized()) w.unmaximize(); else w.maximize();
});
ipcMain.on('window:close', (e) => BrowserWindow.fromWebContents(e.sender)?.close());
ipcMain.handle('window:is-maximized', (e) => BrowserWindow.fromWebContents(e.sender)?.isMaximized() || false);

// --- IPC: SSH exec (one-off command, e.g. for disk usage) ---------------
ipcMain.handle('ssh:exec', (_e, { sessionId, command }) => {
  return new Promise((resolve) => {
    const s = sessions.get(sessionId);
    if (!s) { resolve({ ok: false, error: 'Session not found' }); return; }
    s.client.exec(command, (err, stream) => {
      if (err) { resolve({ ok: false, error: err.message }); return; }
      let stdout = '', stderr = '';
      stream.on('data', (d) => stdout += d.toString('utf8'));
      stream.stderr.on('data', (d) => stderr += d.toString('utf8'));
      stream.on('close', (code) => resolve({ ok: true, stdout, stderr, code }));
    });
  });
});

// --- IPC: SFTP -----------------------------------------------------------
function getSftp(sessionId) {
  const s = sessions.get(sessionId);
  if (!s || !s.sftp) throw new Error('SFTP not ready yet');
  return s.sftp;
}

ipcMain.handle('sftp:list', async (_e, { sessionId, remotePath }) => {
  try {
    const sftp = getSftp(sessionId);
    const abs = await new Promise((res, rej) =>
      sftp.realpath(remotePath || '.', (err, p) => err ? rej(err) : res(p)));
    const entries = await new Promise((res, rej) =>
      sftp.readdir(abs, (err, list) => err ? rej(err) : res(list)));
    const items = entries.map(e => ({
      name: e.filename,
      isDirectory: e.attrs.isDirectory(),
      size: e.attrs.size,
      mtime: e.attrs.mtime * 1000,
      mode: e.attrs.mode,
    })).sort((a, b) => (b.isDirectory - a.isDirectory) || a.name.localeCompare(b.name));
    return { ok: true, path: abs, items };
  } catch (e) { return { ok: false, error: e.message }; }
});

// v0.19.18: elevated listing via `sudo find`. Called when the regular SFTP
// list returns Permission Denied and the user opts into "View with sudo"
// mode. Flow: open an exec channel, feed the sudo password via stdin
// (sudo -S), run `find` with structured tab-separated output that's safer
// to parse than `ls`. Marker line `__SHELLSYNC_DONE__` lets us distinguish
// a successful list from a bail-out (sudo auth failure, nonexistent path).
//
// Password is sent ONLY through the exec stream's stdin — never embedded
// in the command string, where it'd show up in /proc/<pid>/cmdline on the
// server for other users to see.
//
// Scope: listing only. File transfers within sudo mode come in a later
// version — upload-via-/tmp + sudo mv, download-via-sudo-cp-to-/tmp dance
// are both buildable but add complexity.
ipcMain.handle('sftp:sudoList', (_e, { sessionId, path, sudoPassword }) => {
  return new Promise((resolve) => {
    const s = sessions.get(sessionId);
    if (!s) { resolve({ ok: false, error: 'Session not connected.' }); return; }

    // Shell-escape the path using single-quote wrapping. Any embedded
    // single quotes become '\''  (end quote, literal quote, re-open quote).
    const quotedPath = "'" + String(path || '/').replace(/'/g, "'\\''") + "'";

    // Fields: %P=basename, %y=type (d/f/l/b/c/p/s/U), %s=size, %T@=mtime epoch
    // -maxdepth 1 -mindepth 1: direct children only, skip the path itself
    // The echo marker is the sentinel — if we see it, find ran to completion.
    const cmd =
      `sudo -S -p '' -- find ${quotedPath} -maxdepth 1 -mindepth 1 ` +
      `-printf '%P\\t%y\\t%s\\t%T@\\n' 2>/dev/null && echo __SHELLSYNC_DONE__`;

    s.client.exec(cmd, (err, stream) => {
      if (err) { resolve({ ok: false, error: err.message }); return; }
      let stdout = '', stderr = '';
      // Send the password on stdin, then close that side.
      try {
        stream.stdin.write(String(sudoPassword || '') + '\n');
        stream.stdin.end();
      } catch (e) {
        resolve({ ok: false, error: 'Failed to send password: ' + e.message });
        return;
      }
      stream.on('data', (d) => { stdout += d.toString('utf8'); });
      stream.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
      stream.on('close', () => {
        // Sudo auth failure patterns — be strict about these so we can
        // prompt for a fresh password instead of showing a cryptic error.
        if (/incorrect password|sudo: a password is required|authentication failure|sudo: \d+ incorrect password attempts/i.test(stderr)) {
          resolve({ ok: false, error: 'Sudo password incorrect.', authFailed: true });
          return;
        }
        if (/not in the sudoers|not allowed to run sudo/i.test(stderr)) {
          resolve({ ok: false, error: 'This account is not in the sudoers file.' });
          return;
        }
        if (!stdout.includes('__SHELLSYNC_DONE__')) {
          const msg = (stderr.trim() || stdout.trim() || 'Unknown error').slice(0, 300);
          resolve({ ok: false, error: 'Elevated listing failed: ' + msg });
          return;
        }

        // Parse tab-separated lines
        const items = [];
        const lines = stdout.replace('__SHELLSYNC_DONE__', '').split('\n');
        for (const line of lines) {
          if (!line) continue;
          const parts = line.split('\t');
          if (parts.length < 4) continue;
          const [name, type, size, mtimeEpoch] = parts;
          if (!name || name === '.' || name === '..') continue;
          items.push({
            name,
            isDirectory: type === 'd',
            isSymlink: type === 'l',
            size: parseInt(size, 10) || 0,
            mtime: Math.round(parseFloat(mtimeEpoch) * 1000),
          });
        }
        items.sort((a, b) => (b.isDirectory - a.isDirectory) || a.name.localeCompare(b.name));
        resolve({ ok: true, items, elevated: true });
      });
    });
  });
});

// Batch existence check — returns which of these remote paths exist
ipcMain.handle('sftp:exists-batch', async (_e, { sessionId, remotePaths }) => {
  try {
    const sftp = getSftp(sessionId);
    const results = await Promise.all(remotePaths.map(p =>
      new Promise((resolve) => {
        sftp.stat(p, (err, s) => {
          if (err) resolve({ path: p, exists: false });
          else resolve({ path: p, exists: true, isDirectory: s.isDirectory(), size: s.size });
        });
      })
    ));
    return { ok: true, results };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('sftp:mkdir', async (_e, { sessionId, remotePath }) => {
  try {
    const sftp = getSftp(sessionId);
    await new Promise((r, j) => sftp.mkdir(remotePath, (err) => err ? j(err) : r()));
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('sftp:delete', async (_e, { sessionId, remotePath, isDirectory }) => {
  try {
    const sftp = getSftp(sessionId);
    if (isDirectory) await new Promise((r, j) => sftp.rmdir(remotePath, (err) => err ? j(err) : r()));
    else await new Promise((r, j) => sftp.unlink(remotePath, (err) => err ? j(err) : r()));
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('sftp:rename', async (_e, { sessionId, from, to }) => {
  try {
    const sftp = getSftp(sessionId);
    await new Promise((r, j) => sftp.rename(from, to, (err) => err ? j(err) : r()));
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('sftp:upload', async (event, { sessionId, localPath, remotePath }) => {
  try {
    const sftp = getSftp(sessionId);
    const wc = event.sender;
    const stat = fs.statSync(localPath);
    await new Promise((resolve, reject) => {
      sftp.fastPut(localPath, remotePath, {
        step: (transferred) => {
          safeSend(wc, `sftp:progress:${sessionId}`, {
            direction: 'up', name: path.basename(localPath),
            sent: transferred, total: stat.size,
          });
        }
      }, (err) => err ? reject(err) : resolve());
    });
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('sftp:download', async (event, { sessionId, remotePath, localPath }) => {
  try {
    const sftp = getSftp(sessionId);
    const wc = event.sender;
    const stat = await new Promise((r, j) => sftp.stat(remotePath, (err, s) => err ? j(err) : r(s)));
    await new Promise((resolve, reject) => {
      sftp.fastGet(remotePath, localPath, {
        step: (transferred) => {
          safeSend(wc, `sftp:progress:${sessionId}`, {
            direction: 'down', name: path.basename(remotePath),
            sent: transferred, total: stat.size,
          });
        }
      }, (err) => err ? reject(err) : resolve());
    });
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

// --- IPC: Local FS -------------------------------------------------------
ipcMain.handle('local:home', () => os.homedir());
ipcMain.handle('local:list', async (_e, { localPath }) => {
  try {
    const abs = path.resolve(localPath);
    const names = fs.readdirSync(abs);
    const items = names.map(name => {
      try {
        const full = path.join(abs, name);
        const st = fs.statSync(full);
        return { name, isDirectory: st.isDirectory(), size: st.size, mtime: st.mtimeMs };
      } catch { return null; }
    }).filter(Boolean)
      .sort((a, b) => (b.isDirectory - a.isDirectory) || a.name.localeCompare(b.name));
    return { ok: true, path: abs, items };
  } catch (e) { return { ok: false, error: e.message }; }
});

// Batch local existence check
ipcMain.handle('local:exists-batch', (_e, { localPaths }) => {
  const results = localPaths.map(p => {
    try {
      const st = fs.statSync(p);
      return { path: p, exists: true, isDirectory: st.isDirectory(), size: st.size };
    } catch { return { path: p, exists: false }; }
  });
  return { ok: true, results };
});
ipcMain.handle('local:mkdir', (_e, { localPath }) => {
  try { fs.mkdirSync(localPath); return { ok: true }; }
  catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('local:delete', (_e, { localPath, isDirectory }) => {
  try {
    if (isDirectory) fs.rmdirSync(localPath);
    else fs.unlinkSync(localPath);
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('local:rename', (_e, { from, to }) => {
  try { fs.renameSync(from, to); return { ok: true }; }
  catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('local:join', (_e, { base, name }) => path.join(base, name));
ipcMain.handle('local:dirname', (_e, { p }) => path.dirname(p));
ipcMain.handle('local:pick-dir', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  return r.filePaths[0];
});
ipcMain.handle('local:show-in-folder', (_e, { p }) => { shell.showItemInFolder(p); return true; });

// --- Import / export -----------------------------------------------------
ipcMain.handle('sshconfig:import', () => {
  try {
    const cfgPath = path.join(os.homedir(), '.ssh', 'config');
    if (!fs.existsSync(cfgPath)) return { ok: false, error: '~/.ssh/config not found' };
    const text = fs.readFileSync(cfgPath, 'utf8');
    const hosts = parseSshConfig(text);
    return { ok: true, hosts };
  } catch (e) { return { ok: false, error: e.message }; }
});

function parseSshConfig(text) {
  const lines = text.split(/\r?\n/);
  const results = [];
  let current = null;
  for (let raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(\S+)\s+(.+)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === 'host') {
      if (value.includes('*') || value.includes('?')) { current = null; continue; }
      current = { host: value, name: value, port: 22 };
      results.push(current);
    } else if (current) {
      if (key === 'hostname') current.host = value;
      else if (key === 'user') current.username = value;
      else if (key === 'port') current.port = parseInt(value, 10) || 22;
      else if (key === 'identityfile') current.keyPath = value.replace(/^~/, os.homedir());
    }
  }
  return results.filter(h => h.username);
}

ipcMain.handle('sessions:export', async (_e, _incomingIgnored) => {
  const r = await dialog.showSaveDialog({
    defaultPath: 'shellsync-sessions.json',
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (r.canceled || !r.filePath) return { ok: false };
  try {
    // Export renderer-safe view (no passwords, no encrypted blobs).
    // The user re-enters passwords on the target machine — encrypted blobs
    // are DPAPI-bound to this Windows user and won't decrypt elsewhere anyway.
    const exportable = sessionStore.sessions.map(s => {
      const view = { ...s };
      delete view.password;
      delete view.passwordEnc;
      return view;
    });
    fs.writeFileSync(r.filePath, JSON.stringify(exportable, null, 2));
    return { ok: true, path: r.filePath, count: exportable.length };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('sessions:import', async () => {
  const r = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (r.canceled || !r.filePaths[0]) return { ok: false };
  try {
    const data = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
    if (!Array.isArray(data)) return { ok: false, error: 'File is not a session array' };
    return { ok: true, sessions: data };
  } catch (e) { return { ok: false, error: e.message }; }
});

// --- RDP session support -----------------------------------------------
// RDP is delegated to Microsoft's native mstsc.exe — ShellSync writes a
// temporary .rdp file with the session's settings, spawns mstsc against it,
// and gets out of the way. Credentials go to Windows Credential Manager via
// cmdkey; nothing sensitive is ever persisted by ShellSync itself.
//
// This gives admins the full native Windows RDP experience: NLA, CredSSP,
// smart cards, RD Gateway, Kerberos SSO, and any group policy the machine
// already enforces — all handled by mstsc, none reimplemented here.

// Builds a .rdp file body from a session object. The .rdp format is plain
// text — a list of "key:type:value" lines; :i: = integer, :s: = string.
function buildRdpFile(session) {
  const lines = [];
  const displayMode = session.displayMode || 'fullscreen';
  const width = session.width || 1920;
  const height = session.height || 1080;
  const colorDepth = session.colorDepth || 32;
  const port = session.port || 3389;

  // Display
  lines.push(`screen mode id:i:${displayMode === 'fullscreen' ? 2 : 1}`);
  lines.push(`use multimon:i:${session.multiMonitor ? 1 : 0}`);
  if (displayMode === 'custom') {
    lines.push(`desktopwidth:i:${width}`);
    lines.push(`desktopheight:i:${height}`);
  }
  lines.push(`session bpp:i:${colorDepth}`);

  // Target
  lines.push(`full address:s:${session.host}:${port}`);
  if (session.username) {
    const userField = session.domain
      ? `${session.domain}\\${session.username}`
      : session.username;
    lines.push(`username:s:${userField}`);
  }

  // Audio: 0 = play on this computer, 1 = play on remote, 2 = don't play
  const audioMode = session.redirectAudio === 'remote' ? 1
    : session.redirectAudio === 'none' ? 2
    : 0;
  lines.push(`audiomode:i:${audioMode}`);

  // Redirection
  lines.push(`redirectclipboard:i:${session.redirectClipboard !== false ? 1 : 0}`);
  lines.push(`redirectdrives:i:${session.redirectDrives ? 1 : 0}`);
  lines.push(`redirectprinters:i:${session.redirectPrinters ? 1 : 0}`);

  // Security — NLA required, CredSSP on
  lines.push('authentication level:i:2');
  lines.push('enablecredsspsupport:i:1');
  lines.push('prompt for credentials:i:0');
  lines.push('negotiate security layer:i:1');

  // RD Gateway
  if (session.gatewayHost) {
    lines.push(`gatewayhostname:s:${session.gatewayHost}`);
    lines.push('gatewayusagemethod:i:1');
    lines.push('gatewaycredentialssource:i:0');
    lines.push('gatewayprofileusagemethod:i:1');
  } else {
    lines.push('gatewayusagemethod:i:4');
  }

  return lines.join('\r\n') + '\r\n';
}

function logRdpConnection(session) {
  try {
    const entry = {
      timestamp: new Date().toISOString(),
      sessionId: session.id,
      sessionName: session.name,
      host: session.host,
      port: session.port || 3389,
      username: session.username || '',
      domain: session.domain || '',
      gateway: session.gatewayHost || '',
    };
    fs.appendFileSync(rdpLogFile(), JSON.stringify(entry) + '\n');
  } catch { /* logging is best-effort — never fail a connect over a log write */ }
}

async function launchRdpSession(session) {
  const tmpDir = path.join(os.tmpdir(), 'shellsync');
  try { fs.mkdirSync(tmpDir, { recursive: true }); } catch {}

  const rdpPath = path.join(tmpDir, `session-${session.id}-${Date.now()}.rdp`);
  try {
    fs.writeFileSync(rdpPath, buildRdpFile(session), 'utf8');
  } catch (e) {
    return { ok: false, error: 'Failed to write .rdp file: ' + (e.message || e) };
  }

  const args = [rdpPath];
  if (session.adminSession) args.push('/admin');
  if (session.restrictedAdmin) args.push('/restrictedAdmin');

  try {
    // detached + unref means closing ShellSync doesn't kill the RDP session —
    // matches how every real RDP manager (Royal TS, Devolutions RDM) behaves.
    const proc = spawn('mstsc.exe', args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
    });
    proc.unref();

    // Delete the temp .rdp file after mstsc has had time to read it. 5s is
    // ample — mstsc reads the file into memory before it even paints the
    // initial window, so the file on disk isn't needed after that.
    setTimeout(() => { try { fs.unlinkSync(rdpPath); } catch {} }, 5000);

    logRdpConnection(session);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: 'Failed to launch mstsc.exe: ' + (e.message || e) };
  }
}

// Saves credentials to Windows Credential Manager under the TERMSRV/<host>
// key, which is the convention mstsc.exe automatically looks up on connect.
// The password lives as a process argument for the brief lifetime of the
// cmdkey.exe spawn, then is gone — same trade-off Microsoft's own tooling
// makes. ShellSync itself never persists or re-reads the password.
async function saveRdpCredentials({ host, username, domain, password }) {
  if (!host || !username || !password) {
    return { ok: false, error: 'host, username, and password are required' };
  }
  return new Promise((resolve) => {
    const target = `TERMSRV/${host}`;
    const userArg = domain ? `${domain}\\${username}` : username;
    try {
      const proc = spawn('cmdkey.exe', [
        `/generic:${target}`,
        `/user:${userArg}`,
        `/pass:${password}`,
      ], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      let stderr = '';
      proc.stderr.on('data', d => { stderr += d.toString(); });
      proc.on('close', code => {
        if (code === 0) resolve({ ok: true });
        else resolve({ ok: false, error: stderr.trim() || `cmdkey exited with code ${code}` });
      });
      proc.on('error', err => resolve({ ok: false, error: err.message || String(err) }));
    } catch (e) {
      resolve({ ok: false, error: e.message || String(e) });
    }
  });
}

async function deleteRdpCredentials({ host }) {
  if (!host) return { ok: false, error: 'host required' };
  return new Promise((resolve) => {
    try {
      const proc = spawn('cmdkey.exe', [`/delete:TERMSRV/${host}`], {
        windowsHide: true, stdio: ['ignore', 'ignore', 'ignore']
      });
      // cmdkey returns non-zero if the entry didn't exist — that's fine for
      // our purposes (idempotent delete), so resolve ok in both cases.
      proc.on('close', () => resolve({ ok: true }));
      proc.on('error', err => resolve({ ok: false, error: err.message || String(err) }));
    } catch (e) {
      resolve({ ok: false, error: e.message || String(e) });
    }
  });
}

// v0.19.13: RDP handlers only make sense on Windows (they shell out to
// mstsc.exe and cmdkey.exe, which don't exist on Mac/Linux). On other
// platforms, return a predictable error so the renderer can show a toast
// instead of hanging on a never-resolving spawn.
const RDP_NON_WIN_ERROR = { ok: false, error: 'RDP sessions are only supported on Windows.' };
ipcMain.handle('rdp:launch', (_e, session) =>
  process.platform === 'win32' ? launchRdpSession(session) : RDP_NON_WIN_ERROR);
ipcMain.handle('rdp:saveCredentials', (_e, data) =>
  process.platform === 'win32' ? saveRdpCredentials(data) : RDP_NON_WIN_ERROR);
ipcMain.handle('rdp:deleteCredentials', (_e, data) =>
  process.platform === 'win32' ? deleteRdpCredentials(data) : RDP_NON_WIN_ERROR);

// --- IPC: SSH Key Manager (v0.19.26) -------------------------------------
// List all managed keys in keysDir. For each key we return { name, type,
// fingerprint, publicKey, created }. Private key never leaves the main
// process in any response — the renderer only needs the public-facing bits.
ipcMain.handle('keys:list', () => {
  ensureKeysDir();
  const { utils: { parseKey } } = require('ssh2');
  let entries;
  try { entries = fs.readdirSync(keysDir()); }
  catch { return []; }
  const seen = new Set();
  const keys = [];
  for (const file of entries) {
    if (file.endsWith('.pub')) continue;
    if (!safeKeyName(file)) continue;
    if (seen.has(file)) continue;
    seen.add(file);
    const privPath = path.join(keysDir(), file);
    const pubPath = privPath + '.pub';
    let pubText = '';
    try { pubText = fs.readFileSync(pubPath, 'utf8').trim(); } catch {}
    let type = 'unknown';
    let fingerprint = '';
    try {
      const privBuf = fs.readFileSync(privPath);
      const parsed = parseKey(privBuf);
      if (!(parsed instanceof Error)) {
        type = parsed.type;
        fingerprint = sshKeyFingerprint(parsed) || '';
        if (!pubText) pubText = publicLineFromPrivate(privBuf, file);
      }
    } catch {}
    let created = null;
    try { created = fs.statSync(privPath).birthtimeMs || fs.statSync(privPath).ctimeMs; } catch {}
    keys.push({
      name: file,
      type,
      fingerprint,
      publicKey: pubText,
      created,
      privatePath: privPath,
    });
  }
  keys.sort((a, b) => a.name.localeCompare(b.name));
  return keys;
});

// Generate a new ed25519 keypair. Writes PKCS8 PEM private + OpenSSH
// public, both in keysDir. Node's crypto handles the randomness.
ipcMain.handle('keys:generate', (_e, { name, comment }) => {
  const clean = safeKeyName(name);
  if (!clean) return { ok: false, error: 'Invalid key name (use letters, numbers, dot, underscore, hyphen; max 64 chars).' };
  ensureKeysDir();
  const privPath = path.join(keysDir(), clean);
  const pubPath = privPath + '.pub';
  if (fs.existsSync(privPath) || fs.existsSync(pubPath)) {
    return { ok: false, error: 'A key with that name already exists.' };
  }
  try {
    const { generateKeyPairSync } = crypto;
    const { privateKey } = generateKeyPairSync('ed25519', {
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    fs.writeFileSync(privPath, privateKey, { mode: 0o600 });
    const pubLine = publicLineFromPrivate(Buffer.from(privateKey), comment || clean);
    fs.writeFileSync(pubPath, pubLine + '\n');
    return { ok: true, name: clean, publicKey: pubLine, privatePath: privPath };
  } catch (e) {
    try { fs.unlinkSync(privPath); } catch {}
    try { fs.unlinkSync(pubPath); } catch {}
    return { ok: false, error: e.message };
  }
});

// Import an existing key file (PEM or PuTTY .ppk). Copies it into keysDir
// under the given name. Parses it to validate and derive the public key.
ipcMain.handle('keys:import', async (_e, { name }) => {
  const clean = safeKeyName(name);
  if (!clean) return { ok: false, error: 'Invalid key name (use letters, numbers, dot, underscore, hyphen).' };
  ensureKeysDir();
  const privPath = path.join(keysDir(), clean);
  const pubPath = privPath + '.pub';
  if (fs.existsSync(privPath) || fs.existsSync(pubPath)) {
    return { ok: false, error: 'A key with that name already exists.' };
  }
  // Ask the user for the file to import
  const pick = await dialog.showOpenDialog({
    title: 'Import SSH private key',
    properties: ['openFile'],
    filters: [
      { name: 'SSH private keys', extensions: ['pem', 'ppk', 'key', 'id_rsa', 'id_ed25519', ''] },
      { name: 'All files', extensions: ['*'] },
    ],
  });
  if (pick.canceled || !pick.filePaths || !pick.filePaths.length) {
    return { ok: false, error: 'Canceled.', canceled: true };
  }
  const srcPath = pick.filePaths[0];
  try {
    const srcBuf = fs.readFileSync(srcPath);
    const { utils: { parseKey } } = require('ssh2');
    const parsed = parseKey(srcBuf);
    if (parsed instanceof Error) {
      // If it's a passphrase-protected key, ssh2 returns an Error with a
      // specific message. We can't unlock here (would need a passphrase
      // prompt dialog) — leave that for a future release.
      return { ok: false, error: `Could not parse key: ${parsed.message}. Passphrase-protected keys aren't supported yet — decrypt the key first (e.g. ssh-keygen -p -f).` };
    }
    // Copy the private key as-is and derive a fresh public-key line.
    fs.writeFileSync(privPath, srcBuf, { mode: 0o600 });
    const pubLine = publicLineFromPrivate(srcBuf, clean);
    fs.writeFileSync(pubPath, pubLine + '\n');
    return { ok: true, name: clean, publicKey: pubLine, privatePath: privPath };
  } catch (e) {
    try { fs.unlinkSync(privPath); } catch {}
    try { fs.unlinkSync(pubPath); } catch {}
    return { ok: false, error: e.message };
  }
});

ipcMain.handle('keys:delete', (_e, { name }) => {
  const clean = safeKeyName(name);
  if (!clean) return { ok: false, error: 'Invalid key name.' };
  const privPath = path.join(keysDir(), clean);
  const pubPath = privPath + '.pub';
  try { if (fs.existsSync(privPath)) fs.unlinkSync(privPath); } catch (e) {
    return { ok: false, error: `Could not delete private key: ${e.message}` };
  }
  try { if (fs.existsSync(pubPath)) fs.unlinkSync(pubPath); } catch {}
  return { ok: true };
});

ipcMain.handle('keys:getPublic', (_e, { name }) => {
  const clean = safeKeyName(name);
  if (!clean) return { ok: false, error: 'Invalid key name.' };
  const pubPath = path.join(keysDir(), clean + '.pub');
  try {
    const txt = fs.readFileSync(pubPath, 'utf8').trim();
    return { ok: true, publicKey: txt };
  } catch (e) { return { ok: false, error: e.message }; }
});

// Deploy a public key to a target session — the ssh-copy-id equivalent.
// Appends the key to ~/.ssh/authorized_keys with the right perms, after
// de-duping against any existing line. Uses the target session's saved
// credentials (or the password passed in) to open a short-lived SSH
// connection, runs the deploy commands, then disconnects.
ipcMain.handle('keys:deploy', async (event, { name, targetSessionId, password }) => {
  const clean = safeKeyName(name);
  if (!clean) return { ok: false, error: 'Invalid key name.' };
  const pubPath = path.join(keysDir(), clean + '.pub');
  let pubLine;
  try { pubLine = fs.readFileSync(pubPath, 'utf8').trim(); }
  catch (e) { return { ok: false, error: `Could not read public key: ${e.message}` }; }
  if (!pubLine) return { ok: false, error: 'Public key file is empty.' };

  const target = sessionStore.sessions.find(s => s.id === targetSessionId);
  if (!target) return { ok: false, error: 'Target session not found.' };
  if ((target.type || 'ssh') !== 'ssh') return { ok: false, error: 'Target must be an SSH session.' };

  // Build the auth for the deploy connection. Prefer the password the
  // user just typed in the deploy dialog; otherwise fall back to the
  // session's saved credentials (useAgent, key, or stored password).
  let overrides = {};
  if (password) overrides.password = password;
  let cfg;
  try { cfg = buildHopConfig(target, overrides, target.host, target.port, target.username); }
  catch (e) { return { ok: false, error: e.message }; }

  // Host verification — same pattern as the main ssh:connect handler.
  // Fail closed if host is unknown AND the user isn't there to approve
  // (deploy is always interactive so we can prompt).
  const wc = event.sender;
  cfg.hostVerifier = async (keyBuffer, cb) => {
    const info = inspectHostKey(keyBuffer);
    const existing = findKnownHost(target.host, target.port || 22);
    if (existing && existing.keyFingerprint === info.fingerprint) { cb(true); return; }
    const decision = await askUserAboutHostKey(wc, {
      host: target.host, port: target.port || 22,
      keyType: info.keyType, fingerprint: info.fingerprint,
      isMismatch: !!existing,
      existingFingerprint: existing ? existing.keyFingerprint : null,
      existingFirstSeen: existing ? existing.firstSeen : null,
    });
    if (decision.accept) {
      if (decision.remember) rememberHost(target.host, target.port || 22, info, 'manual');
      cb(true);
    } else { cb(false); }
  };

  return new Promise((resolve) => {
    const client = new Client();
    client.on('ready', () => {
      // Escape the public-key line for safe inclusion in a POSIX double-quoted
      // string. Only backslash, dollar, backtick, and double-quote need escaping.
      const safePub = pubLine.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/`/g, '\\`');
      // Idempotent: grep -qxF matches the WHOLE line exactly; if it's
      // already there, we skip the append. Create ~/.ssh with the right
      // perms if it doesn't exist. umask 077 so new files land 600.
      const cmd =
        'umask 077 && ' +
        'mkdir -p ~/.ssh && chmod 700 ~/.ssh && ' +
        'touch ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys && ' +
        `if grep -qxF "${safePub}" ~/.ssh/authorized_keys; then ` +
          'echo "__SHELLSYNC_ALREADY_PRESENT__"; ' +
        'else ' +
          `printf "%s\\n" "${safePub}" >> ~/.ssh/authorized_keys && ` +
          'echo "__SHELLSYNC_APPENDED__"; ' +
        'fi';
      client.exec(cmd, (err, stream) => {
        if (err) { try { client.end(); } catch {} resolve({ ok: false, error: err.message }); return; }
        let out = ''; let errOut = '';
        stream.on('data', (d) => { out += d.toString('utf8'); });
        stream.stderr.on('data', (d) => { errOut += d.toString('utf8'); });
        stream.on('close', (code) => {
          try { client.end(); } catch {}
          if (code !== 0) {
            resolve({ ok: false, error: `Remote command failed (exit ${code}): ${errOut.trim() || out.trim()}` });
            return;
          }
          if (out.includes('__SHELLSYNC_ALREADY_PRESENT__')) {
            resolve({ ok: true, alreadyPresent: true });
          } else if (out.includes('__SHELLSYNC_APPENDED__')) {
            resolve({ ok: true, alreadyPresent: false });
          } else {
            resolve({ ok: false, error: `Unexpected remote response: ${out.trim()}` });
          }
        });
      });
    });
    client.on('error', (err) => resolve({ ok: false, error: err.message }));
    try { client.connect(cfg); }
    catch (err) { resolve({ ok: false, error: err.message }); }
  });
});

// --- IPC: Passwordless sudo setup wizard (v0.19.32) ---------------------
// Deploys a one-line sudoers drop-in file on the target server so the user
// never has to type a sudo password on that server again. Workflow:
//   1. Connect to target SSH (using session's saved creds or the password
//      the user just typed in the wizard dialog).
//   2. Run a single shell script via `sudo -S bash -c '...'`, with the
//      user's current sudo password fed in on stdin (not on cmdline — so
//      it doesn't appear in /proc/<pid>/cmdline or process lists).
//   3. The script writes a sudoers drop-in file at /etc/sudoers.d/<user>
//      with "<user> ALL=(ALL) NOPASSWD:ALL", chmods it 0440 as sudoers
//      requires, and verifies with `sudo -n true` that passwordless sudo
//      now works.
//   4. Return a status to the renderer: success / already-configured /
//      auth-failed / verify-failed / network error.
//
// SECURITY: The drop-in file applies to ONE specific username (the one in
// the SSH session), not ALL. Username is strictly validated against
// POSIX name rules. The sudoers line is NEVER constructed from user-
// typed input directly; it's built from session.username only.
ipcMain.handle('sudo:setupPasswordless', async (event, { targetSessionId, password }) => {
  const target = sessionStore.sessions.find(s => s.id === targetSessionId);
  if (!target) return { ok: false, error: 'Target session not found.' };
  if ((target.type || 'ssh') !== 'ssh') return { ok: false, error: 'Target must be an SSH session.' };
  const username = String(target.username || '').trim();
  // POSIX portable username: letters, digits, dot, underscore, hyphen,
  // cannot start with hyphen or dot. 32 chars max is the typical Linux limit.
  if (!/^[A-Za-z_][A-Za-z0-9._-]{0,31}$/.test(username)) {
    return { ok: false, error: `Target session has an invalid username ("${username}"). Edit the session and set a valid username first.` };
  }

  let overrides = {};
  if (password) overrides.password = password;
  let cfg;
  try { cfg = buildHopConfig(target, overrides, target.host, target.port, target.username); }
  catch (e) { return { ok: false, error: e.message }; }

  // Same TOFU host verification as regular connections.
  const wc = event.sender;
  cfg.hostVerifier = async (keyBuffer, cb) => {
    const info = inspectHostKey(keyBuffer);
    const existing = findKnownHost(target.host, target.port || 22);
    if (existing && existing.keyFingerprint === info.fingerprint) { cb(true); return; }
    const decision = await askUserAboutHostKey(wc, {
      host: target.host, port: target.port || 22,
      keyType: info.keyType, fingerprint: info.fingerprint,
      isMismatch: !!existing,
      existingFingerprint: existing ? existing.keyFingerprint : null,
      existingFirstSeen: existing ? existing.firstSeen : null,
    });
    if (decision.accept) {
      if (decision.remember) rememberHost(target.host, target.port || 22, info, 'manual');
      cb(true);
    } else { cb(false); }
  };

  return new Promise((resolve) => {
    const client = new Client();
    client.on('ready', () => {
      // Build the setup script. Username is already validated above.
      // The script runs as ROOT (via the outer `sudo -S bash`), so any
      // `sudo` call inside this script would also run as root and would
      // always succeed regardless of the user's own sudoers state —
      // which is why v0.19.32 reported "already configured" when it
      // wasn't. To get a correct verdict for the TARGET USER we have to
      // drop back out of root using `su - "$USER" -c 'sudo -n true'`.
      const sudoersLine = `${username} ALL=(ALL) NOPASSWD:ALL`;
      const sudoersPath = `/etc/sudoers.d/${username}`;
      const setupScript = [
        '#!/bin/sh',
        'set -e',
        `USER_TO_CHECK='${username}'`,
        `SUDOERS_FILE='${sudoersPath}'`,
        `LINE='${sudoersLine}'`,
        '# Pre-check as the actual user (not as root): already passwordless?',
        'if su - "$USER_TO_CHECK" -s /bin/sh -c "sudo -n true" >/dev/null 2>&1; then',
        '  echo "__SHELLSYNC_ALREADY__"',
        '  exit 0',
        'fi',
        '# Write the sudoers drop-in file (we are root, this is allowed)',
        'echo "$LINE" > "$SUDOERS_FILE"',
        'chmod 0440 "$SUDOERS_FILE"',
        'chown root:root "$SUDOERS_FILE"',
        '# Verify as the target user — not as root — that sudo is now passwordless',
        'if su - "$USER_TO_CHECK" -s /bin/sh -c "sudo -n true" >/dev/null 2>&1; then',
        '  echo "__SHELLSYNC_OK__"',
        'else',
        '  rm -f "$SUDOERS_FILE"',
        '  echo "__SHELLSYNC_VERIFY_FAIL__"',
        '  exit 1',
        'fi',
      ].join('\n');

      // Wrap the whole thing in a single `sudo -S bash` so sudo authenticates
      // once from stdin and bash runs the script in its elevated shell.
      // Password + newline + the script + EOF are written to sudo's stdin.
      client.exec("sudo -S -p '' bash", (err, stream) => {
        if (err) { try { client.end(); } catch {} resolve({ ok: false, error: err.message }); return; }
        let out = ''; let errOut = '';
        stream.on('data', (d) => { out += d.toString('utf8'); });
        stream.stderr.on('data', (d) => { errOut += d.toString('utf8'); });
        stream.on('close', (code) => {
          try { client.end(); } catch {}
          // Detect auth failures by sudo's canonical error string.
          if (/incorrect password attempts/i.test(errOut) ||
              /sudo: \d+ incorrect password attempt/i.test(errOut) ||
              /authentication failure/i.test(errOut)) {
            resolve({ ok: false, error: 'sudo authentication failed — check that the password is correct and the user is in sudoers at all.' });
            return;
          }
          if (/user .* is not in the sudoers file/i.test(errOut)) {
            resolve({ ok: false, error: 'This user is not in the sudoers file on the target. Ask the sysadmin to add you first.' });
            return;
          }
          if (out.includes('__SHELLSYNC_ALREADY__')) {
            resolve({ ok: true, alreadyConfigured: true });
            return;
          }
          if (out.includes('__SHELLSYNC_OK__')) {
            resolve({ ok: true, alreadyConfigured: false, sudoersPath });
            return;
          }
          if (out.includes('__SHELLSYNC_VERIFY_FAIL__')) {
            resolve({ ok: false, error: 'Wrote the sudoers file but verification failed. The file has been rolled back. Check /etc/sudoers includes "#includedir /etc/sudoers.d".' });
            return;
          }
          // Fall-through: non-zero exit with no sentinel
          resolve({ ok: false, error: `Remote command failed (exit ${code}): ${(errOut || out).trim().slice(0, 300)}` });
        });
        // Feed the password first, then the script, then close stdin.
        try {
          stream.stdin.write(password + '\n');
          stream.stdin.write(setupScript + '\n');
          stream.stdin.end();
        } catch (e) {
          try { client.end(); } catch {}
          resolve({ ok: false, error: `Could not send setup script: ${e.message}` });
        }
      });
    });
    client.on('error', (err) => resolve({ ok: false, error: err.message }));
    try { client.connect(cfg); }
    catch (err) { resolve({ ok: false, error: err.message }); }
  });
});
