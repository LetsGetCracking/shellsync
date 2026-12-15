// xterm globals
const Terminal = window.Terminal;
const FitAddon = window.FitAddon.FitAddon;
const WebLinksAddon = window.WebLinksAddon.WebLinksAddon;
const SearchAddon = window.SearchAddon.SearchAddon;

// --- Defaults ------------------------------------------------------------
const DEFAULT_SETTINGS = {
  fontFamily: 'JetBrains Mono', fontSize: 14, lineHeight: 1.3, fontWeight: 'normal',
  copyOnSelect: true, pasteOnRightClick: true,
  filePanelVisible: true,
  // v0.19.1: minutes of inactivity before App Login re-locks. 0 = never lock.
  // Only takes effect when App Login is enabled. Default 15 minutes.
  autoLockMinutes: 15,
  // v0.19.19: auto-update checking. Default on. If the user clicks "Skip
  // this version" on a specific update toast, skippedVersion remembers it
  // so we don't nag again until there's a newer version.
  autoCheckUpdates: true,
  skippedVersion: '',
  // v0.19.20: layout — sidebar collapse state + file-panel width.
  // sidebarCollapsed: when true, left sidebar shrinks to a 44px icon strip.
  // filePanelWidth: pixel width of the right file-transfer panel. Clamped
  // to [280, 600] at apply time so the user can't drag it off-screen.
  sidebarCollapsed: false,
  filePanelWidth: 340,
  theme: {
    background: '#0A0E17', foreground: '#E8ECF1',
    cursor: '#00FFFF', selectionBackground: '#4B0068',
    black: '#0A0E17', red: '#FF3366', green: '#00FF9F', yellow: '#FFD700',
    blue: '#00B4FF', magenta: '#FF00FF', cyan: '#00FFFF', white: '#E8ECF1',
    brightBlack: '#3A4356', brightRed: '#FF6688', brightGreen: '#66FFC2',
    brightYellow: '#FFE44D', brightBlue: '#66CFFF', brightMagenta: '#FF66FF',
    brightCyan: '#4DFFFF', brightWhite: '#FFFFFF',
  }
};

const PRESETS = {
  'cybercore': DEFAULT_SETTINGS.theme,
  'synthwave': {
    background:'#241B2F', foreground:'#F92AAD', cursor:'#F97E72', selectionBackground:'#5D1876',
    black:'#241B2F', red:'#FE4450', green:'#72F1B8', yellow:'#FEDE5D',
    blue:'#03EDF9', magenta:'#FF7EDB', cyan:'#03EDF9', white:'#F92AAD',
  },
  'matrix': {
    background:'#000000', foreground:'#00FF41', cursor:'#00FF41', selectionBackground:'#003B00',
    black:'#000000', red:'#008F11', green:'#00FF41', yellow:'#00CC33',
    blue:'#005A0F', magenta:'#00B336', cyan:'#00E63A', white:'#00FF41',
  },
  'dracula': {
    background:'#282a36', foreground:'#f8f8f2', cursor:'#f8f8f0', selectionBackground:'#44475a',
    black:'#000000', red:'#ff5555', green:'#50fa7b', yellow:'#f1fa8c',
    blue:'#bd93f9', magenta:'#ff79c6', cyan:'#8be9fd', white:'#bfbfbf',
  },
  'solarized-dark': {
    background:'#002b36', foreground:'#839496', cursor:'#93a1a1', selectionBackground:'#073642',
    black:'#073642', red:'#dc322f', green:'#859900', yellow:'#b58900',
    blue:'#268bd2', magenta:'#d33682', cyan:'#2aa198', white:'#eee8d5',
  },
  'dark': {
    background:'#1e1e1e', foreground:'#d4d4d4', cursor:'#ffffff', selectionBackground:'#264f78',
    black:'#000000', red:'#cd3131', green:'#0dbc79', yellow:'#e5e510',
    blue:'#2472c8', magenta:'#bc3fbc', cyan:'#11a8cd', white:'#e5e5e5',
  },
  // Windows-native light mode. Cool white background matching Windows 11's
  // system light theme, near-black foreground for readability. ANSI colors
  // shifted from the standard palette toward darker, higher-contrast values
  // because default terminal colors (bright cyan, yellow) are unreadable on
  // white — this uses the palette Microsoft ships in Windows Terminal's
  // built-in "Windows 11 Light" theme (formerly "Vintage Light").
  'windows-light': {
    background:'#FFFFFF', foreground:'#000000', cursor:'#000000', selectionBackground:'#ADD6FF',
    black:'#000000', red:'#C50F1F', green:'#13A10E', yellow:'#C19C00',
    blue:'#0037DA', magenta:'#881798', cyan:'#3A96DD', white:'#CCCCCC',
  },
};

// --- Logo SVG (inline, mirrors renderer/logo.svg) -----------------------
// v0.19.35: New icon — terminal window with >_ prompt and a gold SSH/SFTP
// transfer badge (up/down arrows). Matches build/icon.ico and the installer.
const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="100%" height="100%">
  <defs>
    <linearGradient id="ll-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFDC7A"/><stop offset="1" stop-color="#F0A014"/></linearGradient>
    <linearGradient id="ll-slate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3B4573"/><stop offset="1" stop-color="#12162E"/></linearGradient>
    <linearGradient id="ll-gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.30"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/></linearGradient>
  </defs>
  <rect x="80" y="130" width="864" height="720" rx="64" fill="url(#ll-slate)" stroke="#0B0E22" stroke-opacity="0.45" stroke-width="10"/>
  <path d="M80 194 A64 64 0 0 1 144 130 H880 A64 64 0 0 1 944 194 V270 H80 Z" fill="#4C5594"/>
  <circle cx="170" cy="200" r="24" fill="#F5B83D"/>
  <circle cx="244" cy="200" r="24" fill="#AEB6DD"/>
  <circle cx="318" cy="200" r="24" fill="#6F78AA"/>
  <rect x="80" y="130" width="864" height="720" rx="64" fill="url(#ll-gloss)"/>
  <polyline points="200,380 340,480 200,580" fill="none" stroke="#FFFFFF" stroke-width="66" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="400" y1="590" x2="560" y2="590" stroke="#F5B83D" stroke-width="66" stroke-linecap="round"/>
  <circle cx="790" cy="740" r="190" fill="url(#ll-gold)" stroke="#12162E" stroke-width="20"/>
  <g fill="none" stroke="#1A2050" stroke-width="44" stroke-linecap="round" stroke-linejoin="round">
    <line x1="700" y1="840" x2="700" y2="660"/><polyline points="645,715 700,660 755,715"/>
    <line x1="880" y1="640" x2="880" y2="820"/><polyline points="825,765 880,820 935,765"/>
  </g>
</svg>`;

// --- State ---------------------------------------------------------------
let settings = DEFAULT_SETTINGS;
let savedSessions = [];
const tabs = new Map();
let activeTabId = null;
let tabCounter = 0;
let sessionFilter = '';
let sortMode = 'name';
let collapsedFolders = new Set();
// One shared file browser instance, bound to the active tab
let sharedFileBrowser = null;

// --- Custom dropdown (replaces native <select> popup, which Windows renders
// in light mode regardless of color-scheme:dark on some systems) -----------
// Keeps the original <select> in the DOM (visually hidden) as the source of
// truth — any existing code that reads/writes `.value` on it keeps working
// unchanged. We just render our own themed button + list on top of it.
function initCustomSelect(selectId) {
  const select = document.getElementById(selectId);
  if (!select || select.dataset.customized) return;
  select.dataset.customized = '1';

  const wrap = document.createElement('div');
  wrap.className = 'cselect-wrap';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cselect-btn';

  const label = document.createElement('span');
  label.className = 'cselect-label';
  btn.appendChild(label);
  const chevron = document.createElement('span');
  chevron.className = 'cselect-chevron';
  chevron.innerHTML = window.icon('chevron-down', 13);
  btn.appendChild(chevron);

  const list = document.createElement('div');
  list.className = 'cselect-list hidden';

  function buildOptions() {
    list.innerHTML = '';
    [...select.options].forEach(opt => {
      const row = document.createElement('div');
      row.className = 'cselect-option';
      row.textContent = opt.textContent;
      row.dataset.value = opt.value;
      if (opt.value === select.value) row.classList.add('selected');
      // v0.19.38: stopPropagation on both mousedown AND click. The dropdown
      // lives inside <label>Folder ...</label>, and clicking inside a label
      // can forward a synthetic click to the wrapped <select>, which was
      // sometimes triggering a re-open / leaving the list visible. Stopping
      // propagation keeps the click strictly local to the row.
      row.onmousedown = (e) => { e.stopPropagation(); };
      row.onclick = (e) => {
        if (e) { e.stopPropagation(); e.preventDefault(); }
        select.value = opt.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        syncLabel();
        closeList();
      };
      list.appendChild(row);
    });
  }
  function syncLabel() {
    const current = [...select.options].find(o => o.value === select.value);
    label.textContent = current ? current.textContent : select.value;
    list.querySelectorAll('.cselect-option').forEach(row => {
      row.classList.toggle('selected', row.dataset.value === select.value);
    });
  }
  function openList() {
    buildOptions();
    list.classList.remove('hidden');
    wrap.classList.add('open');
    // Close on outside click or Escape (once each)
    setTimeout(() => {
      document.addEventListener('click', onOutsideClick);
      document.addEventListener('keydown', onEscKey);
    }, 0);
  }
  function closeList() {
    list.classList.add('hidden');
    wrap.classList.remove('open');
    document.removeEventListener('click', onOutsideClick);
    document.removeEventListener('keydown', onEscKey);
  }
  function onOutsideClick(e) {
    if (!wrap.contains(e.target)) closeList();
  }
  // v0.19.38: Escape closes the open list. Safety net if something odd
  // keeps it from closing via the row click (the HomeAssistant folder
  // dropdown bug report from v0.19.37).
  function onEscKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); closeList(); }
  }
  btn.onclick = (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (list.classList.contains('hidden')) openList(); else closeList();
  };

  select.style.display = 'none';
  select.parentNode.insertBefore(wrap, select);
  wrap.appendChild(btn);
  wrap.appendChild(list);
  wrap.appendChild(select); // keep select inside wrap for layout/positioning context

  // Expose a refresh hook so code that sets select.value programmatically
  // (e.g. loadSettingsIntoUI) can force the visible label to update.
  select._cselectRefresh = syncLabel;
  // Expose the wrap element itself so callers with custom swap-to-input
  // behavior (e.g. the folder dropdown's "New folder..." flow) can hide/show
  // the themed button+list instead of the (permanently display:none) select.
  select._cselectWrap = wrap;
  syncLabel();
}

// Call this after any code sets a customized select's .value directly
function refreshCustomSelect(selectId) {
  const select = document.getElementById(selectId);
  if (select && select._cselectRefresh) select._cselectRefresh();
}

// Show/hide a customized select's themed button+list (used by the folder
// dropdown's swap-to-text-input flow instead of toggling the native select,
// which is always display:none once customized).
function setCustomSelectVisible(selectId, visible) {
  const select = document.getElementById(selectId);
  if (select && select._cselectWrap) {
    select._cselectWrap.classList.toggle('hidden', !visible);
  } else if (select) {
    // Not yet customized (shouldn't normally happen) — fall back to the select itself
    select.classList.toggle('hidden', !visible);
  }
}
(async function init() {
try {
  console.log('[ShellSync] Init starting...');
  // v0.19.13: tag <body> with the OS so CSS can hide platform-specific
  // UI (e.g. the RDP toggle on macOS, since mstsc.exe is Windows-only).
  // Values: platform-win32, platform-darwin, platform-linux.
  try {
    const p = (window.api && window.api.platform) || 'win32';
    document.body.classList.add('platform-' + p);
    console.log('[ShellSync] Platform:', p);
  } catch (e) {
    console.warn('[ShellSync] platform tag failed:', e);
  }
  document.getElementById('brand-logo').innerHTML = LOGO_SVG;
  document.getElementById('tb-logo').innerHTML = LOGO_SVG;
  hydrateIcons(document);
  bindTitleBar();
  bindLoginScreen();

  // App Login gate: if enabled, block everything else until the correct
  // password is entered. This check is completely independent of session
  // password decryption — DPAPI works the same whether this is on or off.
  let loginStatus;
  try {
    loginStatus = await window.api.loginStatus();
    console.log('[ShellSync] App Login status:', loginStatus);
  } catch (err) {
    console.error('[ShellSync] loginStatus failed:', err);
    loginStatus = { enabled: false };
  }
  if (loginStatus && loginStatus.enabled) {
    showLoginScreen();
    await new Promise((resolve) => {
      const check = () => {
        if (document.getElementById('login-screen').classList.contains('hidden')) resolve();
        else setTimeout(check, 100);
      };
      check();
    });
    console.log('[ShellSync] App Login passed, continuing init');
    // v0.19.0: arm the idle-inactivity auto-lock. It only activates if App
    // Login is enabled — otherwise there's nothing to lock back to.
    enableAutoLockIfNeeded();
  }

  console.log('[ShellSync] Binding UI...');
  bindDiskWidget();
  // v0.19.0: populate the title-bar version from the actual runtime,
  // not a hardcoded string. Falls back gracefully if the IPC fails.
  try {
    const v = await window.api.getAppVersion();
    if (v) document.getElementById('tb-version').textContent = 'v' + v;
  } catch (err) {
    console.warn('[ShellSync] getAppVersion failed:', err);
  }
  const stored = await window.api.getSettings();
  if (stored) {
    // appLogin is main-owned state, not a renderer preference. Keeping it in
    // the renderer's settings cache led to a stale-write bug: enabling App
    // Login updated disk but not the cached object, and a subsequent
    // Settings→Save round-tripped the stale {enabled:false} back to main.
    // v0.17.3 hardened settings:set on the main side to ignore inbound
    // appLogin; this drops it from the renderer's memory as well so no other
    // code path can accidentally read a stale value. loginStatus() is the
    // only correct way to check App Login state.
    const cleaned = { ...stored };
    delete cleaned.appLogin;
    settings = mergeSettings(DEFAULT_SETTINGS, cleaned);
  }
  console.log('[ShellSync] Loading sessions...');
  savedSessions = ((await window.api.getSessions()) || []).map(migrateSession);
  console.log('[ShellSync] Loaded', savedSessions.length, 'sessions');

  // Start every folder collapsed on launch — the user expands the ones they
  // want to see. Only seeded once here, at startup; clicking a folder header
  // afterward manages collapsedFolders normally for the rest of the session.
  savedSessions.forEach(s => { if (s.folder) collapsedFolders.add(s.folder); });

  // One-time notice: if any sessions had a leftover password from the removed
  // master-password feature that couldn't be recovered, tell the user once.
  try {
    const heal = await window.api.getSessionsHealStatus();
    if (heal && heal.healed > 0) {
      setTimeout(() => showToast(
        `${heal.healed} session${heal.healed === 1 ? '' : 's'} had a saved password that couldn't be recovered ` +
        `after a feature change. Please re-enter ${heal.healed === 1 ? 'its' : 'their'} password when convenient.`,
        null, 9000
      ), 600);
    }
  } catch (err) { console.error('[ShellSync] heal-status check failed:', err); }
  applyFilePanelVisibility();
  // v0.19.20: apply persisted layout state before first render
  applySidebarCollapsed();
  applyFilePanelWidth();
  renderSessionTree();
  bindDialogs();
  bindSearchBar();
  bindGlobalShortcuts();
  bindSidebar();
  bindContextMenu();
  bindFilePanel();
  bindMigrationDialog();
  // v0.19.26: SSH Keys manager
  bindKeyManager();
  // v0.19.27: Broadcast input UI (status-bar pill click handler)
  bindBroadcastUI();
  // v0.19.28: Command palette (Ctrl+Shift+P)
  bindPalette();
  // v0.19.31: Broadcast "Send password" modal
  bindBroadcastPasswordDialog();
  // v0.19.32: Passwordless sudo setup wizard
  bindNoPasswdWizard();
  bindHostVerify();
  bindKnownHostsUi();
  bindAppLoginUi();
  // v0.20.0: Two-factor authentication UI
  bindTfaUi();
  loadSettingsIntoUI();
  updateConnectionStatus();
  console.log('[ShellSync] Init complete');

  // v0.9 password migration prompt
  const mig = await window.api.migrationStatus();
  if (mig && mig.pending) showMigrationDialog(mig);

  // v0.10 OpenSSH known_hosts auto-import toast
  const imp = await window.api.knownHostsImportStatus();
  if (imp && imp.imported && imp.count > 0) {
    setTimeout(() => showToast(`Imported ${imp.count} host key${imp.count === 1 ? '' : 's'} from ~/.ssh/known_hosts`), 400);
  }
} catch (err) {
  console.error('[ShellSync] INIT FAILED:', err);
  // Show a visible error so the user isn't stuck at a blank screen
  document.body.insertAdjacentHTML('afterbegin',
    `<div style="position:fixed;top:50px;left:50%;transform:translateX(-50%);z-index:99999;
      background:#2a0010;color:#ff6688;padding:20px 28px;border:1px solid #ff3366;
      border-radius:8px;font-family:monospace;font-size:13px;max-width:600px;
      box-shadow:0 4px 30px rgba(255,51,102,0.5);">
      <strong>ShellSync init failed:</strong><br>
      ${(err && err.message) || String(err)}<br><br>
      <span style="font-size:11px;opacity:0.8;">Check DevTools console (Ctrl+Shift+I) for details.</span>
    </div>`);
}
})();

function bindTitleBar() {
  document.getElementById('tb-min').onclick = () => window.api.winMinimize();
  document.getElementById('tb-max').onclick = () => window.api.winMaximizeToggle();
  document.getElementById('tb-close').onclick = () => window.api.winClose();
  // v0.19.15: user-icon dropdown menu with "Lock ShellSync" option. Clicking
  // the avatar in the top-right opens a context menu positioned just below
  // the icon (so it doesn't go off the top-right edge of the window).
  const avatar = document.getElementById('tb-avatar');
  if (avatar) {
    avatar.onclick = (e) => {
      e.stopPropagation();
      const r = avatar.getBoundingClientRect();
      // Open the menu flush-right under the avatar; showContextMenu
      // re-adjusts if it would overflow the viewport.
      showContextMenu(r.right - 180, r.bottom + 4, [
        { label: 'Lock ShellSync', icon: 'lock', onClick: () => lockShellSync() },
      ]);
    };
  }
}

// v0.19.15: lock the app on demand. If App Login is enabled, show the
// lock screen immediately — the existing unlock flow (type password, hit
// Enter or Unlock) re-hides it on success. If App Login isn't enabled yet,
// we can't actually lock anything, so prompt the user to set one up and
// jump them to Settings if they agree.
async function lockShellSync() {
  let status;
  try {
    status = await window.api.loginStatus();
  } catch (err) {
    console.error('[ShellSync] loginStatus failed:', err);
    status = { enabled: false };
  }
  if (status && status.enabled) {
    showLoginScreen();
    return;
  }
  // No password set — explain and offer to open Settings
  const ok = await window.showConfirmDialog({
    title: 'App Login not set up',
    message: 'You need to set an App Login password before ShellSync can be locked. Open Settings now to create one?',
    confirmLabel: 'Open Settings',
    cancelLabel: 'Not now',
  });
  if (ok) {
    document.getElementById('settings-dialog').classList.remove('hidden');
    // Scroll to the App Login section if we can find it
    const section = document.getElementById('al-status-row');
    if (section) setTimeout(() => section.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
  }
}

// --- Server stats panel (Disk / CPU / RAM) -----------------------------
let statsPollTimer = null;
let statsInFlight = false;    // re-entrance guard: skip tick if previous exec hasn't returned
const STATS_INTERVAL_MS = 5000;

function bindDiskWidget() {
  // legacy shim — not used, but keep to avoid touching init() list
}

function startStatsPolling() {
  stopStatsPolling();
  refreshServerStats(); // immediate
  statsPollTimer = setInterval(refreshServerStats, STATS_INTERVAL_MS);
}
function stopStatsPolling() {
  if (statsPollTimer) { clearInterval(statsPollTimer); statsPollTimer = null; }
  // Don't touch statsInFlight — the exec is still out there and will clear
  // its own flag when it eventually returns. Overwriting to false here would
  // let a NEW poll cycle start before the outstanding exec resolves, which
  // is exactly what this guard exists to prevent.
}

async function refreshServerStats() {
  // Re-entrance guard: on a slow or high-latency SSH server the exec can
  // take longer than the 5s polling interval. Without this, setInterval
  // would keep firing and stack parallel exec channels — a compounding
  // problem the longer the server stays laggy. Silently skip the tick
  // instead; the next interval fires 5s later and probably finds the flag
  // clear again.
  if (statsInFlight) return;

  const t = tabs.get(activeTabId);
  const panel = document.getElementById('stats-panel');
  if (!t || !t.connected) { panel.classList.add('hidden'); return; }
  panel.classList.remove('hidden');

  // Single SSH exec: all stats in one round-trip
  // Delimited output for easy parsing. sleep 0.5 between CPU samples.
  const cmd =
    'echo "===DISK===" && df -Pk / 2>/dev/null | tail -1; ' +
    'echo "===CPU1===" && head -1 /proc/stat 2>/dev/null; ' +
    'sleep 0.5; ' +
    'echo "===CPU2===" && head -1 /proc/stat 2>/dev/null; ' +
    'echo "===CORES===" && (nproc 2>/dev/null || grep -c ^processor /proc/cpuinfo 2>/dev/null); ' +
    'echo "===MEM===" && cat /proc/meminfo 2>/dev/null; ' +
    'echo "===END==="';

  statsInFlight = true;
  try {
    const r = await window.api.sshExec(t.sessionId, cmd);
    if (!r.ok || !r.stdout) return;

    const sections = parseSections(r.stdout);
    updateDiskRow(sections.DISK);
    updateCpuRow(sections.CPU1, sections.CPU2, sections.CORES);
    updateRamRow(sections.MEM);
  } finally {
    // Always clear the guard, even if sshExec threw or returned early —
    // otherwise a single failed poll would deadlock the stats panel until
    // the tab reconnected.
    statsInFlight = false;
  }
}

function parseSections(text) {
  const out = {};
  let current = null; let buf = [];
  text.split(/\r?\n/).forEach(line => {
    const m = line.match(/^===(\w+)===$/);
    if (m) {
      if (current) out[current] = buf.join('\n').trim();
      current = m[1]; buf = [];
    } else if (current) {
      buf.push(line);
    }
  });
  if (current && current !== 'END') out[current] = buf.join('\n').trim();
  return out;
}

// --- Disk ---
function updateDiskRow(diskLine) {
  const row = document.querySelector('.stat-row[data-stat="disk"]');
  if (!diskLine) { markStatNA(row); return; }
  const parts = diskLine.split(/\s+/);
  if (parts.length < 5) { markStatNA(row); return; }
  const totalKb = parseInt(parts[1], 10);
  const usedKb = parseInt(parts[2], 10);
  const availKb = parseInt(parts[3], 10);
  let percent = parseInt(parts[4].replace('%', ''), 10);
  if (isNaN(percent) || isNaN(totalKb)) { markStatNA(row); return; }
  percent = Math.max(0, Math.min(100, percent));
  applyStatRow(row, percent, `${fmtKb(usedKb)} / ${fmtKb(totalKb)} · ${fmtKb(availKb)} free`);
}

// --- CPU ---
// Two /proc/stat samples: first line "cpu  u n s idle iowait irq softirq steal guest gnice"
function updateCpuRow(cpu1, cpu2, coresText) {
  const row = document.querySelector('.stat-row[data-stat="cpu"]');
  if (!cpu1 || !cpu2) { markStatNA(row); return; }
  const a = parseCpuLine(cpu1);
  const b = parseCpuLine(cpu2);
  if (!a || !b) { markStatNA(row); return; }
  const totalDelta = b.total - a.total;
  const idleDelta = b.idle - a.idle;
  if (totalDelta <= 0) { markStatNA(row); return; }
  const percent = Math.max(0, Math.min(100, Math.round((1 - idleDelta / totalDelta) * 100)));
  const cores = parseInt((coresText || '').trim(), 10);
  const detail = (!isNaN(cores) && cores > 0) ? `${cores} core${cores === 1 ? '' : 's'}` : 'usage';
  applyStatRow(row, percent, detail);
}

function parseCpuLine(text) {
  const line = text.split('\n').find(l => l.startsWith('cpu ')) || text.split('\n')[0];
  if (!line) return null;
  const parts = line.trim().split(/\s+/);
  if (parts.length < 5 || parts[0] !== 'cpu') return null;
  const nums = parts.slice(1).map(n => parseInt(n, 10)).filter(n => !isNaN(n));
  if (nums.length < 4) return null;
  const idle = (nums[3] || 0) + (nums[4] || 0); // idle + iowait
  const total = nums.reduce((s, n) => s + n, 0);
  return { idle, total };
}

// --- RAM ---
// Prefer MemAvailable (kernel ≥3.14). Fallback: MemFree + Buffers + Cached
function updateRamRow(memText) {
  const row = document.querySelector('.stat-row[data-stat="ram"]');
  if (!memText) { markStatNA(row); return; }
  const m = {};
  memText.split(/\r?\n/).forEach(line => {
    const p = line.match(/^(\w+):\s+(\d+)\s*kB/i);
    if (p) m[p[1]] = parseInt(p[2], 10);
  });
  const total = m.MemTotal;
  if (!total) { markStatNA(row); return; }
  const avail = m.MemAvailable != null
    ? m.MemAvailable
    : (m.MemFree || 0) + (m.Buffers || 0) + (m.Cached || 0);
  const used = total - avail;
  const percent = Math.max(0, Math.min(100, Math.round((used / total) * 100)));
  applyStatRow(row, percent, `${fmtKb(used)} / ${fmtKb(total)}`);
}

function applyStatRow(row, percent, detail) {
  const ring = row.querySelector('.stat-ring-fg');
  const bar = row.querySelector('.stat-bar-fill');       // may be null on compact rows
  const pctEl = row.querySelector('.stat-percent');
  const detailEl = row.querySelector('.stat-detail');    // may be null on compact rows
  // Ring: circle r=16, circumference ≈ 100.53
  const circumference = 2 * Math.PI * 16;
  const dash = (percent / 100) * circumference;
  ring.setAttribute('stroke-dasharray', `${dash} ${circumference - dash}`);
  if (bar) bar.style.width = percent + '%';
  pctEl.textContent = percent + '%';
  if (detailEl) {
    detailEl.textContent = detail;
    detailEl.classList.remove('na');
  }
  row.classList.toggle('warn', percent >= 85);
}

function markStatNA(row) {
  const ring = row.querySelector('.stat-ring-fg');
  const bar = row.querySelector('.stat-bar-fill');
  const pctEl = row.querySelector('.stat-percent');
  const detailEl = row.querySelector('.stat-detail');
  ring.setAttribute('stroke-dasharray', '0 100');
  if (bar) bar.style.width = '0%';
  pctEl.textContent = 'N/A';
  if (detailEl) {
    detailEl.textContent = 'not available';
    detailEl.classList.add('na');
  }
  row.classList.remove('warn');
}

function fmtKb(kb) {
  if (kb < 1024) return kb + ' KB';
  if (kb < 1024 * 1024) return (kb / 1024).toFixed(1) + ' MB';
  if (kb < 1024 * 1024 * 1024) return (kb / 1024 / 1024).toFixed(1) + ' GB';
  return (kb / 1024 / 1024 / 1024).toFixed(2) + ' TB';
}

// Legacy alias so fileBrowser.js's callback keeps working (refresh disk after transfers)
window.notifyDiskUsageChanged = () => { refreshServerStats(); };

function hydrateIcons(root) {
  root.querySelectorAll('[data-icon]').forEach(el => {
    if (el.dataset.hydrated) return;
    const name = el.dataset.icon;
    const size = parseInt(el.dataset.iconSize || '18', 10);
    el.innerHTML = window.icon(name, size) + (el.textContent || '');
    el.dataset.hydrated = '1';
  });
}

function migrateSession(s) {
  // Session-type discriminator was added in v0.16.0. Anything without an
  // explicit type is legacy SSH and stays SSH — existing sessions are
  // unaffected by the RDP feature.
  const type = s.type === 'rdp' ? 'rdp' : 'ssh';
  const base = {
    id: s.id || crypto.randomUUID(),
    type,
    name: s.name || 'Untitled',
    folder: s.folder || '',
    host: s.host,
    port: s.port || (type === 'rdp' ? 3389 : 22),
    username: s.username,
    tags: Array.isArray(s.tags) ? s.tags : [],
    lastConnected: s.lastConnected || 0,
    // v0.19.9: per-session saved commands. Each entry is { id, name, command }.
    // name is a short label the user picks ("Restart docker stack"), command is
    // the text (can be multi-line) that gets fed through the paste engine when
    // the user clicks the saved command's title.
    savedCommands: Array.isArray(s.savedCommands) ? s.savedCommands : [],
  };
  if (type === 'ssh') {
    return {
      ...base,
      hasPassword: !!s.hasPassword || (typeof s.password === 'string' && s.password.length > 0),
      useAgent: !!s.useAgent,
      keyPath: s.keyPath || '',
      // v0.19.40: these fields were being silently dropped on every load
      // because migrateSession only kept a hardcoded whitelist of SSH
      // fields. That's why Auto-fill sudo password (and the saved sudo
      // password itself, and the jump-host selection) kept resetting after
      // every restart. Added here so they round-trip correctly.
      jumpSessionId: s.jumpSessionId || '',           // v0.19.25
      hasSudoPassword: !!s.hasSudoPassword,           // v0.19.34
      sudoAutoFill: !!s.sudoAutoFill,                 // v0.19.34
    };
  }
  // RDP — passwords live in Windows Credential Manager, never in the store.
  // `hasSavedCredentials` is just a UI hint so the dialog can show a
  // "Clear saved" button; the actual secret isn't accessible from here.
  return {
    ...base,
    domain: s.domain || '',
    gatewayHost: s.gatewayHost || '',
    displayMode: s.displayMode || 'fullscreen',
    width: s.width || 1920,
    height: s.height || 1080,
    colorDepth: s.colorDepth || 32,
    multiMonitor: !!s.multiMonitor,
    adminSession: !!s.adminSession,
    restrictedAdmin: !!s.restrictedAdmin,
    redirectClipboard: s.redirectClipboard !== false, // default true
    redirectDrives: !!s.redirectDrives,
    redirectPrinters: !!s.redirectPrinters,
    redirectAudio: s.redirectAudio || 'local',
    hasSavedCredentials: !!s.hasSavedCredentials,
  };
}

function mergeSettings(base, o) {
  return { ...base, ...o, theme: { ...base.theme, ...(o.theme || {}) } };
}

// Track which sessions are actively connected (for status dots)
function isSessionConnected(sessionId) {
  for (const t of tabs.values()) {
    if (t.session.id === sessionId && t.connected) return true;
  }
  return false;
}

// --- Session tree --------------------------------------------------------
function renderSessionTree() {
  const container = document.getElementById('session-tree');
  container.innerHTML = '';

  const q = sessionFilter.toLowerCase().trim();
  const filtered = savedSessions.filter(s => {
    if (!q) return true;
    return s.name.toLowerCase().includes(q)
      || s.host.toLowerCase().includes(q)
      || (s.username || '').toLowerCase().includes(q)
      || (s.folder || '').toLowerCase().includes(q)
      || s.tags.some(t => t.toLowerCase().includes(q));
  });

  const groups = new Map();
  filtered.forEach(s => {
    const f = s.folder || '';
    if (!groups.has(f)) groups.set(f, []);
    groups.get(f).push(s);
  });

  const folderNames = [...groups.keys()].sort((a, b) => {
    if (a === '') return -1;
    if (b === '') return 1;
    return a.localeCompare(b);
  });

  for (const f of folderNames) {
    const items = groups.get(f);
    if (sortMode === 'recent') items.sort((a, b) => (b.lastConnected || 0) - (a.lastConnected || 0));
    else items.sort((a, b) => a.name.localeCompare(b.name));
  }

  folderNames.forEach(folderName => {
    const items = groups.get(folderName);
    if (folderName === '') {
      items.forEach(s => container.appendChild(renderSessionItem(s)));
    } else {
      const isCollapsed = collapsedFolders.has(folderName);
      const folder = document.createElement('div');
      folder.className = 'folder' + (isCollapsed ? ' collapsed' : '');
      const header = document.createElement('div');
      header.className = 'folder-header';
      header.innerHTML = `<span class="caret">${window.icon('chevron-down', 12)}</span><span>${escapeHtml(folderName)}</span><span class="count">${items.length}</span>`;
      header.onclick = () => {
        if (collapsedFolders.has(folderName)) collapsedFolders.delete(folderName);
        else collapsedFolders.add(folderName);
        renderSessionTree();
      };
      const children = document.createElement('div'); children.className = 'folder-children';
      items.forEach(s => children.appendChild(renderSessionItem(s)));
      folder.appendChild(header); folder.appendChild(children);
      container.appendChild(folder);
    }
  });

  refreshFolderDropdown();
}

function renderSessionItem(s) {
  const li = document.createElement('div');
  li.className = 'session-item';
  // Multi-shade dot state
  const connected = isSessionConnected(s.id);
  const isActiveTab = tabs.get(activeTabId)?.session?.id === s.id && connected;
  const now = Date.now();
  const recentMs = 24 * 60 * 60 * 1000; // 1 day
  const idleMs = 30 * 24 * 60 * 60 * 1000; // 30 days

  if (isActiveTab) li.classList.add('active', 'dot-active');
  else if (connected) li.classList.add('dot-connected');
  else if (s.lastConnected && (now - s.lastConnected) < recentMs) li.classList.add('dot-recent');
  else if (s.lastConnected && (now - s.lastConnected) < idleMs) li.classList.add('dot-idle');
  // else: default empty dot (never or very long ago)

  const typeBadge = s.type === 'rdp'
    ? `<span class="session-type-badge type-rdp" title="RDP session">RDP</span>`
    : '';
  li.innerHTML = `
    <span class="status-dot"></span>
    <div class="meta">
      <span class="name">${escapeHtml(s.name)}${typeBadge}</span>
      ${s.tags.length ? `<span class="tags">${s.tags.map(escapeHtml).join(' · ')}</span>` : ''}
    </div>
  `;
  li.onclick = () => openSession(s);
  li.oncontextmenu = (e) => {
    e.preventDefault();
    // v0.19.9: SSH-only — "Saved commands..." gives per-session snippet
    // list that opens the paste preview on click. RDP sessions have no shell
    // to paste into, so the item is hidden for them.
    const items = [
      { label: 'Open', icon: 'play', onClick: () => openSession(s) },
      { label: 'Edit...', icon: 'edit', onClick: () => openSessionDialog(s) },
    ];
    if (s.type !== 'rdp') {
      items.push({ label: 'Saved commands...', icon: 'bookmark', onClick: () => openSavedCommandsDialog(s) });
    }
    items.push(
      { label: 'Move to folder...', icon: 'folder', onClick: () => moveSessionToFolder(s) },
      { sep: true },
    );
    showContextMenu(e.clientX, e.clientY, [
      ...items,
      { label: 'Delete', icon: 'trash', onClick: async () => {
        // For RDP sessions with saved Windows credentials, offer to also
        // remove the Credential Manager entry so we don't leave orphaned
        // Windows-level state behind after the session is gone.
        const isRdpWithCreds = s.type === 'rdp' && s.hasSavedCredentials;
        const dialogOpts = {
          title: 'Delete Session', message: `Delete "${s.name}"? This cannot be undone.`,
          confirmLabel: 'Delete', danger: true,
        };
        if (isRdpWithCreds) {
          dialogOpts.checkbox = {
            label: 'Also remove saved Windows credentials for this host',
            defaultChecked: true,
          };
        }
        const result = await window.showConfirmDialog(dialogOpts);
        const confirmed = isRdpWithCreds ? result.confirmed : result;
        if (!confirmed) return;
        if (isRdpWithCreds && result.checked) {
          try { await window.api.rdpDeleteCredentials({ host: s.host }); } catch {}
        }
        savedSessions = savedSessions.filter(x => x.id !== s.id);
        window.api.setSessions(savedSessions);
        renderSessionTree();
      }},
    ]);
  };
  return li;
}

function refreshFolderDropdown() {
  const sel = document.getElementById('s-folder');
  const cur = sel.value;
  const folders = [...new Set(savedSessions.map(s => s.folder).filter(Boolean))].sort();
  sel.innerHTML = '<option value="">(root)</option>' +
    folders.map(f => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`).join('') +
    '<option value="__new__">➕ New folder...</option>';
  sel.value = cur;
  refreshCustomSelect('s-folder');
}

function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c =>
  ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

function moveSessionToFolder(s) {
  const dlg = document.getElementById('move-folder-dialog');
  const sel = document.getElementById('mf-select');
  const newInput = document.getElementById('mf-new');

  // Populate dropdown with existing folders + "new folder" option
  const folders = [...new Set(savedSessions.map(x => x.folder).filter(Boolean))].sort();
  sel.innerHTML =
    '<option value="">(root)</option>' +
    folders.map(f => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`).join('') +
    '<option value="__new__">➕ New folder...</option>';
  sel.value = s.folder || '';
  refreshCustomSelect('mf-select');
  setCustomSelectVisible('mf-select', true);
  newInput.classList.add('hidden');
  newInput.value = '';

  document.getElementById('mf-desc').textContent = `Move "${s.name}" to which folder?`;

  const commitNewFolder = () => {
    const name = newInput.value.trim();
    newInput.classList.add('hidden');
    setCustomSelectVisible('mf-select', true);
    if (!name) { sel.value = ''; refreshCustomSelect('mf-select'); return; }
    const existing = [...sel.options].find(o => o.value === name);
    if (!existing) {
      const opt = document.createElement('option');
      opt.value = name; opt.textContent = name;
      sel.insertBefore(opt, sel.querySelector('option[value="__new__"]'));
    }
    sel.value = name;
    refreshCustomSelect('mf-select');
  };

  sel.onchange = () => {
    if (sel.value === '__new__') {
      setCustomSelectVisible('mf-select', false);
      newInput.classList.remove('hidden');
      newInput.value = '';
      setTimeout(() => newInput.focus(), 40);
    }
  };
  newInput.onkeydown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); commitNewFolder(); }
    else if (e.key === 'Escape') { e.preventDefault(); newInput.value = ''; commitNewFolder(); }
  };
  newInput.onblur = () => commitNewFolder();

  document.getElementById('mf-cancel').onclick = () => dlg.classList.add('hidden');
  document.getElementById('mf-save').onclick = () => {
    // If they were still in "new folder" input mode, commit first
    if (!newInput.classList.contains('hidden')) commitNewFolder();
    s.folder = sel.value === '__new__' ? '' : sel.value;
    window.api.setSessions(savedSessions);
    renderSessionTree();
    dlg.classList.add('hidden');
  };

  dlg.classList.remove('hidden');
}

// --- Sidebar bindings ----------------------------------------------------
function bindSidebar() {
  const filter = document.getElementById('session-filter');
  filter.oninput = () => { sessionFilter = filter.value; renderSessionTree(); };
  document.querySelectorAll('input[name="sort"]').forEach(r => {
    r.onchange = () => { sortMode = r.value; renderSessionTree(); };
  });
  document.getElementById('import-btn').onclick = () =>
    document.getElementById('import-dialog').classList.remove('hidden');
  document.getElementById('export-btn').onclick = async () => {
    const r = await window.api.exportSessions(savedSessions);
    if (r && r.ok) showToast(`Exported ${savedSessions.length} sessions to ${r.path}`);
  };
  document.getElementById('new-folder-btn').onclick = openCreateFolderDialog;
  bindCreateFolderDialog();
}

function openCreateFolderDialog() {
  const dlg = document.getElementById('create-folder-dialog');
  const nameInput = document.getElementById('cf-name');
  const createBtn = document.getElementById('cf-create');
  const list = document.getElementById('cf-sessions-list');

  nameInput.value = '';
  createBtn.disabled = true;

  // Build session checkboxes
  if (!savedSessions.length) {
    list.innerHTML = '<div class="cf-empty">No sessions yet — create a session first, or you can create an empty folder.</div>';
  } else {
    list.innerHTML = savedSessions.map(s => `
      <label class="cf-session-row">
        <input type="checkbox" data-session-id="${escapeHtml(s.id)}" />
        <span class="cf-session-name">${escapeHtml(s.name)}</span>
        <span class="cf-session-current">${s.folder ? `in "${escapeHtml(s.folder)}"` : ''}</span>
      </label>
    `).join('');
  }

  dlg.classList.remove('hidden');
  setTimeout(() => nameInput.focus(), 40);
}

function bindCreateFolderDialog() {
  const dlg = document.getElementById('create-folder-dialog');
  const nameInput = document.getElementById('cf-name');
  const createBtn = document.getElementById('cf-create');

  nameInput.oninput = () => {
    createBtn.disabled = !nameInput.value.trim();
  };
  nameInput.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!createBtn.disabled) createBtn.click();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      dlg.classList.add('hidden');
    }
  };
  document.getElementById('cf-cancel').onclick = () => dlg.classList.add('hidden');
  createBtn.onclick = async () => {
    const name = nameInput.value.trim();
    if (!name) return;
    // Move any checked sessions to this folder
    const checked = [...document.querySelectorAll('#cf-sessions-list input:checked')]
      .map(cb => cb.dataset.sessionId);
    let movedCount = 0;
    savedSessions.forEach(s => {
      if (checked.includes(s.id)) { s.folder = name; movedCount++; }
    });
    // If no sessions selected, we still want the folder to "exist" in the UI so the user
    // sees success. Since folders are just properties of sessions in our data model,
    // an empty folder can't persist. We show a helpful message instead.
    if (movedCount === 0) {
      showToast(`Folder "${name}" is ready — add sessions to it when creating/editing them.`);
    } else {
      await window.api.setSessions(savedSessions);
      renderSessionTree();
      showToast(`Created "${name}" with ${movedCount} session${movedCount === 1 ? '' : 's'}`);
    }
    dlg.classList.add('hidden');
  };
}

// --- File panel toggle ---------------------------------------------------
function bindFilePanel() {
  document.getElementById('fp-collapse-btn').onclick = () => setFilePanelVisible(false);
  document.getElementById('fp-expand-btn').onclick = () => setFilePanelVisible(true);
  // v0.19.20: file panel resize drag + sidebar collapse
  bindFilePanelResize();
  bindSidebarCollapse();
  // v0.19.24: Reset-display button in Settings → Layout
  const resetBtn = document.getElementById('layout-reset-btn');
  const resetStatus = document.getElementById('layout-reset-status');
  if (resetBtn) {
    resetBtn.onclick = () => {
      resetLayoutToDefaults();
      if (resetStatus) {
        resetStatus.textContent = 'Layout reset.';
        setTimeout(() => { resetStatus.textContent = ''; }, 2500);
      }
    };
  }
}

// v0.19.24: Reset the layout to startup defaults — sidebar visible,
// file panel visible, file panel back to 340px. Called from Settings.
function resetLayoutToDefaults() {
  settings.sidebarCollapsed = false;
  settings.filePanelVisible = true;
  settings.filePanelWidth = 340;
  window.api.setSettings(settings);
  applySidebarCollapsed();
  applyFilePanelVisibility();
  applyFilePanelWidth();
  const t = tabs.get(activeTabId);
  if (t) requestAnimationFrame(() => {
    t.fit.fit();
    window.api.sshResize(t.sessionId, t.term.cols, t.term.rows);
  });
}

// v0.19.20: Sidebar collapse — toggles between full sidebar and a thin
// vertical strip. Persisted in settings so it survives restart.
function bindSidebarCollapse() {
  const collapseBtn = document.getElementById('sidebar-collapse-btn');
  const expandBtn = document.getElementById('sidebar-expand-btn');
  if (collapseBtn) collapseBtn.onclick = () => setSidebarCollapsed(true);
  if (expandBtn) expandBtn.onclick = () => setSidebarCollapsed(false);
}
function setSidebarCollapsed(collapsed) {
  settings.sidebarCollapsed = !!collapsed;
  window.api.setSettings(settings);
  applySidebarCollapsed();
  // Refit active terminal — the center column just changed width.
  const t = tabs.get(activeTabId);
  if (t) requestAnimationFrame(() => {
    t.fit.fit();
    window.api.sshResize(t.sessionId, t.term.cols, t.term.rows);
  });
}
function applySidebarCollapsed() {
  const app = document.getElementById('app');
  const sidebar = document.getElementById('sidebar');
  const strip = document.getElementById('sidebar-collapsed-strip');
  // v0.19.21: toggle .hidden DIRECTLY on each element too, not only on #app.
  // The cascade-only approach in v0.19.20 left the sidebar visible under
  // some conditions, which squished the whole layout when the grid tried
  // to fit 4 children into 3 columns.
  if (settings.sidebarCollapsed) {
    app.classList.add('sidebar-collapsed');
    if (sidebar) sidebar.classList.add('hidden');
    if (strip) strip.classList.remove('hidden');
  } else {
    app.classList.remove('sidebar-collapsed');
    if (sidebar) sidebar.classList.remove('hidden');
    if (strip) strip.classList.add('hidden');
  }
}

// v0.19.20: File panel resize — drag the left-edge handle to change
// the --col-file-panel CSS var; persist the final width on mouseup.
function bindFilePanelResize() {
  const handle = document.getElementById('fp-resize-handle');
  if (!handle) return;
  const app = document.getElementById('app');
  let dragging = false;
  let startX = 0;
  let startWidth = 340;
  const MIN_W = 280;
  const MAX_W = 600;

  handle.addEventListener('mousedown', (e) => {
    dragging = true;
    startX = e.clientX;
    startWidth = Number(settings.filePanelWidth) || 340;
    handle.classList.add('dragging');
    document.body.classList.add('fp-resizing');
    e.preventDefault();
  });
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    // Dragging left (negative dx) should MAKE the file panel wider,
    // so we subtract dx from the width (not add).
    const dx = e.clientX - startX;
    let w = startWidth - dx;
    if (w < MIN_W) w = MIN_W;
    if (w > MAX_W) w = MAX_W;
    app.style.setProperty('--col-file-panel', w + 'px');
    // Live-update settings (don't persist on every pixel — do that on mouseup)
    settings.filePanelWidth = w;
  });
  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    handle.classList.remove('dragging');
    document.body.classList.remove('fp-resizing');
    window.api.setSettings(settings);
    // Refit terminal to new center-column width
    const t = tabs.get(activeTabId);
    if (t) requestAnimationFrame(() => {
      t.fit.fit();
      window.api.sshResize(t.sessionId, t.term.cols, t.term.rows);
    });
  });
}
function applyFilePanelWidth() {
  const app = document.getElementById('app');
  let w = Number(settings.filePanelWidth) || 340;
  if (w < 280) w = 280;
  if (w > 600) w = 600;
  app.style.setProperty('--col-file-panel', w + 'px');
}
function setFilePanelVisible(visible) {
  settings.filePanelVisible = visible;
  window.api.setSettings(settings);
  applyFilePanelVisibility();
  // Refit active terminal after grid change AND tell the remote about the new width
  const t = tabs.get(activeTabId);
  if (t) requestAnimationFrame(() => {
    t.fit.fit();
    window.api.sshResize(t.sessionId, t.term.cols, t.term.rows);
  });
}
function applyFilePanelVisibility() {
  const app = document.getElementById('app');
  const expandBtn = document.getElementById('fp-expand-btn');
  if (settings.filePanelVisible) {
    app.classList.remove('no-file-panel');
    expandBtn.classList.add('hidden');
  } else {
    app.classList.add('no-file-panel');
    expandBtn.classList.remove('hidden');
  }
}

// --- Context menu --------------------------------------------------------
function bindContextMenu() {
  const menu = document.getElementById('context-menu');
  document.addEventListener('click', () => menu.classList.add('hidden'));
}
function showContextMenu(x, y, items) {
  const menu = document.getElementById('context-menu');
  menu.innerHTML = '';
  items.forEach(it => {
    if (it.sep) {
      const s = document.createElement('div'); s.className = 'menu-sep';
      menu.appendChild(s);
    } else {
      const el = document.createElement('div');
      el.className = 'menu-item';
      const iconHtml = it.icon ? `<span class="icon-wrap">${window.icon(it.icon, 15)}</span>` : '';
      el.innerHTML = `${iconHtml}<span>${escapeHtml(it.label)}</span>`;
      el.onclick = (e) => { e.stopPropagation(); menu.classList.add('hidden'); it.onClick(); };
      menu.appendChild(el);
    }
  });
  menu.style.left = x + 'px'; menu.style.top = y + 'px';
  menu.classList.remove('hidden');
  requestAnimationFrame(() => {
    const r = menu.getBoundingClientRect();
    if (r.right > window.innerWidth) menu.style.left = (window.innerWidth - r.width - 4) + 'px';
    if (r.bottom > window.innerHeight) menu.style.top = (window.innerHeight - r.height - 4) + 'px';
  });
}
window.showContextMenu = showContextMenu;

// --- Session dialog ------------------------------------------------------
let editingSessionId = null;
let editingPasswordDirty = false; // did the user actually change the password field?
let editingSudoPasswordDirty = false; // v0.19.34: same tracking for sudo password field

async function openSessionDialog(existing) {
  editingSessionId = existing ? existing.id : null;
  editingPasswordDirty = false;
  const type = existing ? (existing.type || 'ssh') : 'ssh';

  // v0.19.13: on non-Windows (Mac/Linux), the RDP toggle is hidden by CSS
  // and the title drops the "or RDP" wording. Any existing RDP sessions
  // in the session store still render in the sidebar (so a user who syncs
  // sessions between Windows and Mac doesn't lose them), but you can't
  // create new RDP sessions here.
  const isWin = !window.api || window.api.platform === 'win32';
  document.getElementById('session-dialog-title').textContent =
    existing ? 'Edit Session' : (isWin ? 'New SSH or RDP Session' : 'New SSH Session');

  refreshFolderDropdown();
  document.getElementById('s-name').value = existing ? existing.name : '';
  document.getElementById('s-folder').value = existing ? existing.folder : '';
  refreshCustomSelect('s-folder');
  document.getElementById('s-host').value = existing ? existing.host : '';
  document.getElementById('s-port').value = existing ? existing.port : (type === 'rdp' ? 3389 : 22);
  document.getElementById('s-user').value = existing ? (existing.username || '') : '';
  document.getElementById('s-tags').value = existing ? existing.tags.join(', ') : '';

  // Set up the type toggle and show the right field group. Disable switching
  // when editing an existing session — silently converting an SSH session to
  // RDP (or vice versa) would strip fields and probably confuse the user.
  setSessionDialogType(type);
  const sshBtn = document.getElementById('s-type-ssh');
  const rdpBtn = document.getElementById('s-type-rdp');
  if (existing) {
    sshBtn.disabled = true; rdpBtn.disabled = true;
    sshBtn.style.opacity = rdpBtn.style.opacity = '0.5';
    sshBtn.style.cursor = rdpBtn.style.cursor = 'not-allowed';
  } else {
    sshBtn.disabled = false; rdpBtn.disabled = false;
    sshBtn.style.opacity = rdpBtn.style.opacity = '';
    sshBtn.style.cursor = rdpBtn.style.cursor = '';
  }

  if (type === 'ssh') {
    // SSH-specific fields
    const passField = document.getElementById('s-pass');
    const clearBtn = document.getElementById('s-pass-clear');
    passField.value = '';
    if (existing && existing.hasPassword) {
      passField.placeholder = '••••••••  (saved — leave blank to keep)';
      if (clearBtn) clearBtn.classList.remove('hidden');
    } else {
      passField.placeholder = '';
      if (clearBtn) clearBtn.classList.add('hidden');
    }
    document.getElementById('s-key').value = existing ? existing.keyPath : '';
    const useAgent = document.getElementById('s-use-agent');
    useAgent.checked = existing ? !!existing.useAgent : false;
    applyUseAgentDisable();
    // v0.19.34: sudo password + auto-fill toggle
    const sudoField = document.getElementById('s-sudo-pass');
    const sudoClear = document.getElementById('s-sudo-pass-clear');
    if (sudoField) {
      sudoField.value = '';
      sudoField.style.borderColor = '';
      if (existing && existing.hasSudoPassword) {
        sudoField.placeholder = '••••••••  (saved — leave blank to keep)';
        if (sudoClear) sudoClear.classList.remove('hidden');
      } else {
        sudoField.placeholder = 'leave blank if you set up passwordless sudo';
        if (sudoClear) sudoClear.classList.add('hidden');
      }
    }
    const autofill = document.getElementById('s-sudo-autofill');
    if (autofill) autofill.checked = existing ? !!existing.sudoAutoFill : false;
    editingSudoPasswordDirty = false;
    // v0.19.26: populate the key picker from managed keys, select the
    // matching one if the session's current keyPath points to a managed key.
    populateSessionKeyPicker(existing ? existing.keyPath : '');
    // v0.19.25: Jump host dropdown — list every other SSH session as a
    // possible jump. Exclude the session being edited (prevents loops) and
    // exclude RDP sessions (no SSH tunnel to forward through).
    populateJumpHostDropdown(existing ? existing.id : null,
      existing ? (existing.jumpSessionId || '') : '');
  } else {
    // RDP-specific fields
    document.getElementById('s-rdp-domain').value = existing ? (existing.domain || '') : '';
    const rdpPass = document.getElementById('s-rdp-pass');
    const rdpClearBtn = document.getElementById('s-rdp-pass-clear');
    rdpPass.value = '';
    if (existing && existing.hasSavedCredentials) {
      rdpPass.placeholder = '••••••••  (saved in Credential Manager)';
      if (rdpClearBtn) rdpClearBtn.classList.remove('hidden');
    } else {
      rdpPass.placeholder = 'Save to Windows Credential Manager';
      if (rdpClearBtn) rdpClearBtn.classList.add('hidden');
    }
    document.getElementById('s-rdp-display-mode').value = existing ? (existing.displayMode || 'fullscreen') : 'fullscreen';
    document.getElementById('s-rdp-width').value = existing ? (existing.width || 1920) : 1920;
    document.getElementById('s-rdp-height').value = existing ? (existing.height || 1080) : 1080;
    document.getElementById('s-rdp-color-depth').value = existing ? String(existing.colorDepth || 32) : '32';
    document.getElementById('s-rdp-multimon').checked = existing ? !!existing.multiMonitor : false;
    document.getElementById('s-rdp-gateway').value = existing ? (existing.gatewayHost || '') : '';
    document.getElementById('s-rdp-admin').checked = existing ? !!existing.adminSession : false;
    document.getElementById('s-rdp-restricted-admin').checked = existing ? !!existing.restrictedAdmin : false;
    document.getElementById('s-rdp-clip').checked = existing ? existing.redirectClipboard !== false : true;
    document.getElementById('s-rdp-drives').checked = existing ? !!existing.redirectDrives : false;
    document.getElementById('s-rdp-printers').checked = existing ? !!existing.redirectPrinters : false;
    document.getElementById('s-rdp-audio').value = existing ? (existing.redirectAudio || 'local') : 'local';
    applyRdpDisplayModeVisibility();
  }
  document.getElementById('session-dialog').classList.remove('hidden');
}

// v0.19.25: Populate the jump host dropdown. Lists every SSH session EXCEPT
// the one being edited (prevents A → A loops), RDP sessions (no SSH tunnel),
// and sessions whose jump chain would loop back to the current one.
function populateJumpHostDropdown(editingId, currentValue) {
  const sel = document.getElementById('s-jump');
  if (!sel) return;
  sel.innerHTML = '<option value="">— None (direct connection) —</option>';

  // Build a set of sessions that cannot be chosen as a jump because picking
  // them would create a loop. A session is excluded if following its own
  // jump chain eventually arrives back at editingId.
  const sessionsById = new Map(savedSessions.map(s => [s.id, s]));
  function loopsBackTo(startId, targetId, depth) {
    if (depth > 10) return true; // paranoid: treat >10 hops as a loop
    const s = sessionsById.get(startId);
    if (!s || !s.jumpSessionId) return false;
    if (s.jumpSessionId === targetId) return true;
    return loopsBackTo(s.jumpSessionId, targetId, depth + 1);
  }

  const candidates = savedSessions
    .filter(s => (s.type || 'ssh') === 'ssh')
    .filter(s => s.id !== editingId)
    .filter(s => !editingId || !loopsBackTo(s.id, editingId, 0))
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  for (const s of candidates) {
    const opt = document.createElement('option');
    opt.value = s.id;
    const folder = s.folder ? `${s.folder} / ` : '';
    opt.textContent = `${folder}${s.name}  (${s.username || '?'}@${s.host}:${s.port || 22})`;
    sel.appendChild(opt);
  }
  sel.value = currentValue || '';
  refreshCustomSelect('s-jump');
}

// Swaps the dialog between SSH and RDP field groups. Only called for NEW
// sessions — editing an existing session locks the type (see openSessionDialog).
function setSessionDialogType(type) {
  const sshBtn = document.getElementById('s-type-ssh');
  const rdpBtn = document.getElementById('s-type-rdp');
  const sshFields = document.getElementById('s-ssh-fields');
  const rdpFields = document.getElementById('s-rdp-fields');
  const portField = document.getElementById('s-port');

  if (type === 'rdp') {
    rdpBtn.classList.add('active'); sshBtn.classList.remove('active');
    sshFields.classList.add('hidden'); rdpFields.classList.remove('hidden');
    // Nudge the port to the RDP default only if it's still the SSH default
    if (portField.value === '22' || !portField.value) portField.value = '3389';
  } else {
    sshBtn.classList.add('active'); rdpBtn.classList.remove('active');
    rdpFields.classList.add('hidden'); sshFields.classList.remove('hidden');
    if (portField.value === '3389' || !portField.value) portField.value = '22';
  }
  // Update the title too, but only for NEW sessions (edit keeps "Edit Session")
  if (!editingSessionId) {
    document.getElementById('session-dialog-title').textContent = 'New SSH or RDP Session';
  }
}

function applyRdpDisplayModeVisibility() {
  const mode = document.getElementById('s-rdp-display-mode').value;
  const customBox = document.getElementById('s-rdp-custom-size');
  if (mode === 'custom') customBox.classList.remove('hidden');
  else customBox.classList.add('hidden');
}

function applyUseAgentDisable() {
  const useAgent = document.getElementById('s-use-agent');
  const passField = document.getElementById('s-pass');
  const keyField = document.getElementById('s-key');
  const clearBtn = document.getElementById('s-pass-clear');
  const disabled = useAgent.checked;
  passField.disabled = disabled;
  keyField.disabled = disabled;
  if (clearBtn) clearBtn.disabled = disabled;
  passField.style.opacity = disabled ? '0.5' : '';
  keyField.style.opacity = disabled ? '0.5' : '';
}

function bindDialogs() {
  document.getElementById('new-session-btn').onclick = () => openSessionDialog(null);
  document.getElementById('s-cancel').onclick = () =>
    document.getElementById('session-dialog').classList.add('hidden');

  // v0.19.36: Backdrop-click to close REMOVED. Dialogs now only close via
  // explicit Save / Cancel / Close buttons. The old behavior was catching
  // mouseup events from a text-selection drag that ended outside the card,
  // which closed the dialog mid-edit — a frustrating lost-work footgun.

  // Track when the user actually modifies the password field so we know
  // whether to keep the encrypted saved password or replace it.
  const passField = document.getElementById('s-pass');
  passField.addEventListener('input', () => { editingPasswordDirty = true; });
  // v0.19.34: same dirty-tracking for the sudo password field
  const sudoField = document.getElementById('s-sudo-pass');
  if (sudoField) sudoField.addEventListener('input', () => { editingSudoPasswordDirty = true; });

  // SSH agent toggle: disables password/key fields when checked
  document.getElementById('s-use-agent').addEventListener('change', applyUseAgentDisable);

  // SSH/RDP type toggle — only meaningful for new sessions; openSessionDialog
  // disables these buttons when editing an existing one.
  document.getElementById('s-type-ssh').onclick = () => {
    if (document.getElementById('s-type-ssh').disabled) return;
    setSessionDialogType('ssh');
  };
  document.getElementById('s-type-rdp').onclick = () => {
    if (document.getElementById('s-type-rdp').disabled) return;
    setSessionDialogType('rdp');
  };
  document.getElementById('s-rdp-display-mode').onchange = applyRdpDisplayModeVisibility;

  // RDP: "Clear saved credentials" removes the entry from Windows Credential
  // Manager immediately (not deferred until Save). We ask for confirmation
  // because it's a Windows-level side effect, not just a form field.
  const rdpClearBtn = document.getElementById('s-rdp-pass-clear');
  if (rdpClearBtn) {
    rdpClearBtn.onclick = async (e) => {
      e.preventDefault();
      if (!editingSessionId) return;
      const s = savedSessions.find(x => x.id === editingSessionId);
      if (!s) return;
      if (!confirm(`Remove saved Windows credentials for ${s.host}?`)) return;
      const result = await window.api.rdpDeleteCredentials({ host: s.host });
      if (result && result.ok) {
        s.hasSavedCredentials = false;
        document.getElementById('s-rdp-pass').placeholder = 'saved credentials removed';
        rdpClearBtn.classList.add('hidden');
        await window.api.setSessions(savedSessions);
      } else {
        alert('Could not remove saved credentials: ' + (result && result.error || 'unknown error'));
      }
    };
  }

  // Optional "Clear saved password" button
  const clearBtn = document.getElementById('s-pass-clear');
  let clearRequested = false;
  if (clearBtn) {
    clearBtn.onclick = (e) => {
      e.preventDefault();
      clearRequested = true;
      passField.value = '';
      passField.placeholder = 'saved password will be removed';
      passField.style.borderColor = 'var(--danger)';
      editingPasswordDirty = false;
    };
  }

  // v0.19.34: "Clear saved sudo password" button, same pattern
  const sudoClearBtn = document.getElementById('s-sudo-pass-clear');
  let clearSudoRequested = false;
  if (sudoClearBtn) {
    sudoClearBtn.onclick = (e) => {
      e.preventDefault();
      clearSudoRequested = true;
      if (sudoField) {
        sudoField.value = '';
        sudoField.placeholder = 'saved sudo password will be removed';
        sudoField.style.borderColor = 'var(--danger)';
      }
      editingSudoPasswordDirty = false;
    };
  }

  // Folder dropdown: when "➕ New folder..." is chosen, swap to an inline
  // text input (no browser prompt(), which is disabled in Electron by default).
  const folderSel = document.getElementById('s-folder');
  const folderNewInput = document.getElementById('s-folder-new');
  folderSel.onchange = (e) => {
    if (e.target.value === '__new__') {
      setCustomSelectVisible('s-folder', false);
      folderNewInput.classList.remove('hidden');
      folderNewInput.value = '';
      setTimeout(() => folderNewInput.focus(), 40);
    }
  };
  const commitNewFolder = () => {
    const name = folderNewInput.value.trim();
    // Always swap back to the dropdown
    folderNewInput.classList.add('hidden');
    setCustomSelectVisible('s-folder', true);
    if (!name) { folderSel.value = ''; refreshCustomSelect('s-folder'); return; }
    // Avoid duplicates
    const existing = [...folderSel.options].find(o => o.value === name);
    if (!existing) {
      const opt = document.createElement('option');
      opt.value = name; opt.textContent = name;
      folderSel.insertBefore(opt, folderSel.querySelector('option[value="__new__"]'));
    }
    folderSel.value = name;
    refreshCustomSelect('s-folder');
  };
  folderNewInput.onkeydown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); commitNewFolder(); }
    else if (e.key === 'Escape') { e.preventDefault(); folderNewInput.value = ''; commitNewFolder(); }
  };
  folderNewInput.onblur = () => commitNewFolder();

  document.getElementById('s-save').onclick = async () => {
    // Determine session type. For edits it's fixed (toggle is disabled);
    // for new sessions it's whichever button is currently active.
    const isRdp = document.getElementById('s-type-rdp').classList.contains('active');

    const name = document.getElementById('s-name').value.trim() || 'Untitled';
    const folder = document.getElementById('s-folder').value === '__new__' ? '' : document.getElementById('s-folder').value;
    const host = document.getElementById('s-host').value.trim();
    const port = parseInt(document.getElementById('s-port').value, 10) || (isRdp ? 3389 : 22);
    const username = document.getElementById('s-user').value.trim();
    const tags = document.getElementById('s-tags').value.split(',').map(t => t.trim()).filter(Boolean);

    if (!host) { alert('Host is required'); return; }
    // Username is only strictly required for SSH — RDP allows the user to
    // leave it blank and enter it interactively at the mstsc prompt.
    if (!isRdp && !username) { alert('Username is required for SSH sessions'); return; }

    let data;
    if (isRdp) {
      data = {
        type: 'rdp',
        name, folder, host, port, username, tags,
        domain: document.getElementById('s-rdp-domain').value.trim(),
        gatewayHost: document.getElementById('s-rdp-gateway').value.trim(),
        displayMode: document.getElementById('s-rdp-display-mode').value,
        width: parseInt(document.getElementById('s-rdp-width').value, 10) || 1920,
        height: parseInt(document.getElementById('s-rdp-height').value, 10) || 1080,
        colorDepth: parseInt(document.getElementById('s-rdp-color-depth').value, 10) || 32,
        multiMonitor: document.getElementById('s-rdp-multimon').checked,
        adminSession: document.getElementById('s-rdp-admin').checked,
        restrictedAdmin: document.getElementById('s-rdp-restricted-admin').checked,
        redirectClipboard: document.getElementById('s-rdp-clip').checked,
        redirectDrives: document.getElementById('s-rdp-drives').checked,
        redirectPrinters: document.getElementById('s-rdp-printers').checked,
        redirectAudio: document.getElementById('s-rdp-audio').value,
      };

      // If a password was typed, save it directly to Windows Credential
      // Manager via cmdkey.exe. ShellSync itself never stores the password.
      const rdpPassValue = document.getElementById('s-rdp-pass').value;
      if (rdpPassValue.length > 0) {
        if (!username) {
          alert('Username is required to save credentials to Windows Credential Manager.');
          return;
        }
        const credResult = await window.api.rdpSaveCredentials({
          host: data.host,
          username: data.username,
          domain: data.domain,
          password: rdpPassValue,
        });
        if (!credResult.ok) {
          alert('Could not save credentials to Windows Credential Manager: ' + credResult.error +
            '\n\nThe session will still be saved; you can save credentials again later.');
        } else {
          data.hasSavedCredentials = true;
        }
      }
    } else {
      // SSH — original logic path
      const useAgent = document.getElementById('s-use-agent').checked;
      const passValue = document.getElementById('s-pass').value;
      // v0.19.25: jump host — empty string means no jump
      const jumpSessionId = (document.getElementById('s-jump').value || '').trim();
      // v0.19.34: sudo password + auto-fill flag
      const sudoPassValue = (document.getElementById('s-sudo-pass') || {}).value || '';
      const sudoAutoFill = !!(document.getElementById('s-sudo-autofill') || {}).checked;
      data = {
        type: 'ssh',
        name, folder, host, port, username, tags,
        keyPath: useAgent ? '' : document.getElementById('s-key').value.trim(),
        useAgent,
        jumpSessionId,
        sudoAutoFill,
      };
      // Password intent: three cases
      //   - user clicked Clear button:   clearPassword: true
      //   - user typed something (dirty): newPassword: <the string>
      //   - user did neither:             no field sent → main keeps existing enc password
      if (clearRequested) {
        data.clearPassword = true;
      } else if (editingPasswordDirty) {
        data.newPassword = passValue;
      } else if (!editingSessionId && passValue.length > 0) {
        // brand-new session — treat any typed password as newPassword
        data.newPassword = passValue;
      }
      // v0.19.34: same three-case routing for the sudo password
      if (clearSudoRequested) {
        data.clearSudoPassword = true;
      } else if (editingSudoPasswordDirty) {
        data.newSudoPassword = sudoPassValue;
      } else if (!editingSessionId && sudoPassValue.length > 0) {
        data.newSudoPassword = sudoPassValue;
      }
    }

    let session;
    if (editingSessionId) {
      const idx = savedSessions.findIndex(s => s.id === editingSessionId);
      if (idx >= 0) {
        savedSessions[idx] = { ...savedSessions[idx], ...data };
        if (!isRdp) {
          if (data.clearPassword) savedSessions[idx].hasPassword = false;
          else if (typeof data.newPassword === 'string') savedSessions[idx].hasPassword = data.newPassword.length > 0;
          savedSessions[idx].newPassword = data.newPassword;
          savedSessions[idx].clearPassword = data.clearPassword;
          // v0.19.34: same local-copy maintenance for sudo password
          if (data.clearSudoPassword) savedSessions[idx].hasSudoPassword = false;
          else if (typeof data.newSudoPassword === 'string') savedSessions[idx].hasSudoPassword = data.newSudoPassword.length > 0;
          savedSessions[idx].newSudoPassword = data.newSudoPassword;
          savedSessions[idx].clearSudoPassword = data.clearSudoPassword;
          savedSessions[idx].sudoAutoFill = data.sudoAutoFill;
        }
        // Preserve hasSavedCredentials for RDP unless we just wrote new creds
        if (isRdp && data.hasSavedCredentials === undefined) {
          savedSessions[idx].hasSavedCredentials = savedSessions[idx].hasSavedCredentials || false;
        }
        session = savedSessions[idx];
      }
    } else {
      const localCopy = { ...data };
      if (!isRdp) {
        localCopy.hasPassword = typeof data.newPassword === 'string' && data.newPassword.length > 0;
        // v0.19.34: parallel for sudo password
        localCopy.hasSudoPassword = typeof data.newSudoPassword === 'string' && data.newSudoPassword.length > 0;
      }
      session = migrateSession(localCopy);
      if (!isRdp) {
        session.newPassword = data.newPassword;
        session.newSudoPassword = data.newSudoPassword;
      }
      if (isRdp && data.hasSavedCredentials) session.hasSavedCredentials = true;
      savedSessions.push(session);
    }

    const setResult = await window.api.setSessions(savedSessions);

    // Strip transient SSH intent fields from local copy after save
    savedSessions.forEach(s => {
      delete s.newPassword; delete s.clearPassword;
      // v0.19.34: same cleanup for sudo intent fields
      delete s.newSudoPassword; delete s.clearSudoPassword;
    });

    // Warn if SSH password encryption failed for any session
    if (setResult && setResult.encryptionFailed && setResult.encryptionFailed.length > 0) {
      alert(
        'Could not encrypt password for: ' + setResult.encryptionFailed.join(', ') +
        '\n\nOS encryption (DPAPI) is unavailable. The password was NOT saved.'
      );
    }

    renderSessionTree();
    document.getElementById('session-dialog').classList.add('hidden');
    if (!editingSessionId) openSession(session);
    editingSessionId = null;
    editingPasswordDirty = false;
    clearRequested = false;
    document.getElementById('s-pass').style.borderColor = '';
  };

  document.getElementById('imp-cancel').onclick = () =>
    document.getElementById('import-dialog').classList.add('hidden');
  document.getElementById('imp-ssh-config').onclick = async () => {
    document.getElementById('import-dialog').classList.add('hidden');
    const r = await window.api.importSshConfig();
    if (!r.ok) { alert('Import failed: ' + r.error); return; }
    if (!r.hosts.length) { alert('No usable hosts found (need at least Host + User).'); return; }
    r.hosts.forEach(h => {
      const s = migrateSession({ ...h, folder: 'Imported from ssh_config' });
      savedSessions.push(s);
    });
    await window.api.setSessions(savedSessions);
    renderSessionTree();
    alert(`Imported ${r.hosts.length} sessions.`);
  };
  document.getElementById('imp-json').onclick = async () => {
    document.getElementById('import-dialog').classList.add('hidden');
    const r = await window.api.importSessions();
    if (!r || !r.ok) { if (r && r.error) alert(r.error); return; }
    r.sessions.forEach(x => {
      const s = migrateSession(x); s.id = crypto.randomUUID();
      savedSessions.push(s);
    });
    await window.api.setSessions(savedSessions);
    renderSessionTree();
    alert(`Imported ${r.sessions.length} sessions.`);
  };

  document.getElementById('open-settings-btn').onclick = () =>
    document.getElementById('settings-dialog').classList.remove('hidden');
  document.getElementById('settings-close').onclick = () =>
    document.getElementById('settings-dialog').classList.add('hidden');
  document.getElementById('settings-apply').onclick = () => {
    applyUIToSettings();
    window.api.setSettings(settings);
    applySettingsToAllTerminals();
    document.getElementById('settings-dialog').classList.add('hidden');
  };
  // v0.19.36: Backdrop-click close removed — see session-dialog note above.
  // Replace native <select> popups for font family/weight, and the folder
  // pickers, with a themed dropdown — Windows renders native <select> popups
  // in light mode regardless of color-scheme:dark on some systems.
  initCustomSelect('opt-font-family');
  initCustomSelect('opt-font-weight');
  initCustomSelect('s-folder');
  initCustomSelect('mf-select');
  document.querySelectorAll('.presets button').forEach(b => {
    b.onclick = () => {
      const p = PRESETS[b.dataset.preset];
      const cp = (settings.customPresets && settings.customPresets[b.dataset.preset]);
      const chosen = p || cp;
      if (!chosen) return;
      // Read whatever colors are currently in the pickers (which may
      // include unsaved tweaks the user just made) — applyUIToSettings
      // syncs them into settings.theme first, then we overwrite with
      // the preset. This way choosing a preset always feels like a full
      // reset to that preset's palette, not a partial merge with whatever
      // the pickers had.
      settings.theme = { ...settings.theme, ...chosen };
      loadSettingsIntoUI();
    };
  });
  renderCustomPresets();
  document.getElementById('save-preset-btn').onclick = onSavePresetClick;
}

// --- Custom theme presets (v0.18.0) ------------------------------------
// Users can save the current color settings under a name they choose.
// These live in settings.customPresets = { [id]: { name, theme } } and
// render as buttons alongside the built-in presets. Right-click a custom
// preset to delete it. Names are shown; IDs are stable slug-like strings.
function renderCustomPresets() {
  const container = document.getElementById('custom-presets');
  container.innerHTML = '';
  const cps = settings.customPresets || {};
  Object.keys(cps).forEach(id => {
    const entry = cps[id];
    const btn = document.createElement('button');
    btn.dataset.preset = id;
    btn.textContent = entry.name || id;
    btn.title = 'Click to apply · Right-click to delete';
    btn.onclick = () => {
      settings.theme = { ...settings.theme, ...entry.theme };
      loadSettingsIntoUI();
    };
    btn.oncontextmenu = async (e) => {
      e.preventDefault();
      const ok = await window.showConfirmDialog({
        title: 'Delete Preset',
        message: `Delete "${entry.name}"? This can't be undone.`,
        confirmLabel: 'Delete', danger: true,
      });
      if (!ok) return;
      delete settings.customPresets[id];
      window.api.setSettings(settings);
      renderCustomPresets();
    };
    container.appendChild(btn);
  });
}

async function onSavePresetClick() {
  // Grab whatever colors the pickers currently show (which may differ from
  // settings.theme if the user has been tweaking without hitting Apply yet)
  applyUIToSettings();

  const name = await window.showPromptDialog({
    title: 'Save color preset',
    message: 'Give this preset a name.',
    placeholder: 'My theme',
  });
  if (name === null) return; // cancelled
  const trimmed = name.trim();
  if (!trimmed) return;

  // Build a stable ID from the name — kebab-case, ASCII only. Falls back
  // to a random suffix if the slug collides with a built-in or existing.
  let id = 'custom-' + trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!id || id === 'custom-') id = 'custom-' + Math.random().toString(36).slice(2, 8);
  if (!settings.customPresets) settings.customPresets = {};
  // If a custom preset with the same slug exists, offer to overwrite
  if (settings.customPresets[id]) {
    const ok = await window.showConfirmDialog({
      title: 'Overwrite preset',
      message: `A preset named "${settings.customPresets[id].name}" already exists. Overwrite it?`,
      confirmLabel: 'Overwrite',
    });
    if (!ok) return;
  }

  // Snapshot the theme (shallow clone is enough — theme values are strings)
  settings.customPresets[id] = { name: trimmed, theme: { ...settings.theme } };
  window.api.setSettings(settings);
  renderCustomPresets();
  showToast(`Saved preset "${trimmed}"`);
}

function loadSettingsIntoUI() {
  document.getElementById('opt-font-family').value = settings.fontFamily;
  document.getElementById('opt-font-size').value = settings.fontSize;
  document.getElementById('opt-line-height').value = settings.lineHeight;
  document.getElementById('opt-font-weight').value = settings.fontWeight;
  refreshCustomSelect('opt-font-family');
  refreshCustomSelect('opt-font-weight');
  document.getElementById('opt-copy-on-select').checked = !!settings.copyOnSelect;
  document.getElementById('opt-paste-on-right-click').checked = !!settings.pasteOnRightClick;
  // v0.19.1: auto-lock timeout
  const autoLockField = document.getElementById('opt-autolock');
  if (autoLockField) autoLockField.value = Number(settings.autoLockMinutes) || 0;
  // v0.19.19: auto-update checkbox
  const upd = document.getElementById('opt-auto-updates');
  if (upd) upd.checked = settings.autoCheckUpdates !== false;
  const t = settings.theme;
  document.getElementById('c-background').value = t.background;
  document.getElementById('c-foreground').value = t.foreground;
  document.getElementById('c-cursor').value = t.cursor;
  document.getElementById('c-selection').value = t.selectionBackground;
  ['black','red','green','yellow','blue','magenta','cyan','white'].forEach(k =>
    document.getElementById('c-' + k).value = t[k]);
}
function applyUIToSettings() {
  settings.fontFamily = document.getElementById('opt-font-family').value;
  settings.fontSize = parseInt(document.getElementById('opt-font-size').value, 10);
  settings.lineHeight = parseFloat(document.getElementById('opt-line-height').value);
  settings.fontWeight = document.getElementById('opt-font-weight').value;
  settings.copyOnSelect = document.getElementById('opt-copy-on-select').checked;
  settings.pasteOnRightClick = document.getElementById('opt-paste-on-right-click').checked;
  // v0.19.1: auto-lock timeout. Clamp to a sane range (0 to 999 minutes ≈ 16 hours).
  // Value 0 = never lock. Anything negative or non-numeric silently becomes 0.
  const autoLockField = document.getElementById('opt-autolock');
  if (autoLockField) {
    let mins = parseInt(autoLockField.value, 10);
    if (!isFinite(mins) || mins < 0) mins = 0;
    if (mins > 999) mins = 999;
    settings.autoLockMinutes = mins;
    // Re-arm the timer immediately so the new value takes effect without a restart
    refreshAutoLockAfterSettingChange();
  }
  // v0.19.19: auto-update toggle
  const upd = document.getElementById('opt-auto-updates');
  if (upd) settings.autoCheckUpdates = !!upd.checked;
  const t = settings.theme;
  t.background = document.getElementById('c-background').value;
  t.foreground = document.getElementById('c-foreground').value;
  t.cursor = document.getElementById('c-cursor').value;
  t.selectionBackground = document.getElementById('c-selection').value;
  ['black','red','green','yellow','blue','magenta','cyan','white'].forEach(k =>
    t[k] = document.getElementById('c-' + k).value);
}

// --- Search bar ----------------------------------------------------------
function bindSearchBar() {
  const input = document.getElementById('search-input');
  const doSearch = (dir) => {
    const t = tabs.get(activeTabId);
    if (!t || !t.searchAddon) return;
    const opts = {
      caseSensitive: document.getElementById('search-case').checked,
      regex: document.getElementById('search-regex').checked,
    };
    if (dir === 'next') t.searchAddon.findNext(input.value, opts);
    else t.searchAddon.findPrevious(input.value, opts);
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); doSearch(e.shiftKey ? 'prev' : 'next'); }
    else if (e.key === 'Escape') { hideSearchBar(); }
  };
  document.getElementById('search-next').onclick = () => doSearch('next');
  document.getElementById('search-prev').onclick = () => doSearch('prev');
  document.getElementById('search-close').onclick = () => hideSearchBar();
}
function showSearchBar() {
  document.getElementById('search-bar').classList.remove('hidden');
  document.getElementById('search-input').focus();
  document.getElementById('search-input').select();
}
function hideSearchBar() {
  document.getElementById('search-bar').classList.add('hidden');
  const t = tabs.get(activeTabId);
  if (t) t.term.focus();
}

// --- Global keyboard shortcuts ------------------------------------------
function bindGlobalShortcuts() {
  window.addEventListener('keydown', (e) => {
    const el = document.activeElement;
    const inDialog = el && el.closest && el.closest('.dialog:not(.hidden)');
    if (inDialog) return;
    const inSidebarFilter = el && el.id === 'session-filter';
    const inFilePanel = el && el.closest && el.closest('#file-panel');
    const inSearchBar = el && el.closest && el.closest('#search-bar');

    if (e.ctrlKey && !e.shiftKey && !e.altKey) {
      if (e.key === 'f' || e.key === 'F') { e.preventDefault(); showSearchBar(); return; }
      if (e.key === 'Tab') { e.preventDefault(); cycleTab(1); return; }
      if (e.key === 'w' || e.key === 'W') {
        e.preventDefault(); if (activeTabId) closeTab(activeTabId); return;
      }
      if (e.key === 'b' || e.key === 'B') {
        e.preventDefault(); setFilePanelVisible(!settings.filePanelVisible); return;
      }
      // v0.19.20: Ctrl+\ toggles the left sidebar collapse state
      if (e.key === '\\') {
        e.preventDefault(); setSidebarCollapsed(!settings.sidebarCollapsed); return;
      }
      if (inSidebarFilter || inFilePanel || inSearchBar) return;
      if (e.key === 't' || e.key === 'T') { e.preventDefault(); openSessionDialog(null); return; }
      if (e.key === 'd' || e.key === 'D') { e.preventDefault(); duplicateTab(activeTabId); return; }
      if (e.key === '=' || e.key === '+') { e.preventDefault(); bumpGlobalFontSize(1); return; }
      if (e.key === '-') { e.preventDefault(); bumpGlobalFontSize(-1); return; }
      if (e.key === '0') {
        e.preventDefault(); settings.fontSize = 14; window.api.setSettings(settings);
        loadSettingsIntoUI(); applySettingsToAllTerminals(); return;
      }
    }
    if (e.ctrlKey && e.shiftKey && e.key === 'Tab') {
      e.preventDefault(); cycleTab(-1); return;
    }
    // v0.19.27: Ctrl+Shift+B toggles the current active tab into the broadcast group
    if (e.ctrlKey && e.shiftKey && (e.key === 'B' || e.key === 'b')) {
      e.preventDefault();
      const t = tabs.get(activeTabId);
      if (t) toggleBroadcastMember(t.sessionId);
      return;
    }
    // v0.19.28: Ctrl+Shift+P opens the command palette
    if (e.ctrlKey && e.shiftKey && (e.key === 'P' || e.key === 'p')) {
      e.preventDefault();
      openPalette();
      return;
    }
  });
}

function cycleTab(dir) {
  const ids = [...tabs.keys()];
  if (ids.length === 0) return;
  const idx = ids.indexOf(activeTabId);
  const next = ids[(idx + dir + ids.length) % ids.length];
  setActiveTab(next);
}
function bumpGlobalFontSize(delta) {
  settings.fontSize = Math.max(8, Math.min(48, settings.fontSize + delta));
  window.api.setSettings(settings);
  loadSettingsIntoUI();
  applySettingsToAllTerminals();
}
function duplicateTab(tabId) {
  const t = tabs.get(tabId); if (!t) return;
  openSession(t.session, { forceDuplicate: true });
}

// --- Sessions / tabs ----------------------------------------------------
function openSession(session, opts = {}) {
  // RDP sessions delegate to mstsc.exe — no ShellSync tab is created,
  // because the RDP UI is Microsoft's native window. See openRdpSession.
  if (session.type === 'rdp') {
    // v0.19.13: on non-Windows, there's no mstsc.exe to delegate to. We
    // keep the session in the sidebar (so Windows users who share this
    // sessions.json with a Mac don't lose data), but opening it is a toast.
    const isWin = !window.api || window.api.platform === 'win32';
    if (!isWin) {
      showToast('RDP sessions are only supported on Windows.');
      return;
    }
    openRdpSession(session);
    return;
  }

  // If this session already has an open tab, switch to it instead of creating
  // a duplicate. Bypassed when the caller explicitly wants a duplicate (e.g.
  // "Duplicate tab" menu item or Ctrl+D shortcut), so those actually create
  // a second live tab instead of just switching to the one you're already on.
  if (!opts.forceDuplicate) {
    for (const [existingTabId, entry] of tabs) {
      if (entry.session && entry.session.id === session.id) {
        setActiveTab(existingTabId);
        showToast(`Switched to existing tab: ${session.name}`);
        return;
      }
    }
  }

  session.lastConnected = Date.now();
  window.api.setSessions(savedSessions);

  const tabId = 'tab-' + (++tabCounter);
  const sessionId = 'ssh-' + tabId;

  const tabEl = document.createElement('div');
  tabEl.className = 'tab';
  tabEl.innerHTML = `
    <span class="tab-icon">${window.icon('server', 14)}</span>
    <span class="tname">${escapeHtml(session.name)}</span>
    <span class="close">${window.icon('x', 14)}</span>
  `;
  tabEl.querySelector('.tname').onclick = () => setActiveTab(tabId);
  tabEl.querySelector('.close').onclick = (e) => { e.stopPropagation(); closeTab(tabId); };
  tabEl.oncontextmenu = (e) => {
    e.preventDefault();
    // v0.19.27: broadcast toggle for this tab
    const inGroup = broadcastGroup.has(sessionId);
    const items = [
      { label: 'Duplicate tab', icon: 'copy', onClick: () => duplicateTab(tabId) },
      { label: 'Reconnect', icon: 'rotate-cw', onClick: () => reconnectTab(tabId) },
      { sep: true },
      {
        label: inGroup ? 'Remove from broadcast' : 'Add to broadcast (Ctrl+Shift+B)',
        icon: inGroup ? 'x' : 'radio',
        onClick: () => toggleBroadcastMember(sessionId),
      },
    ];
    if (broadcastGroup.size > 0) {
      items.push({ label: 'Stop broadcasting (all)', icon: 'x', onClick: () => clearBroadcastGroup() });
    }
    items.push({ sep: true });
    items.push({ label: 'Close tab', icon: 'x', onClick: () => closeTab(tabId) });
    showContextMenu(e.clientX, e.clientY, items);
  };
  document.getElementById('tab-bar').appendChild(tabEl);

  const workspace = document.createElement('div');
  workspace.className = 'workspace';
  const paneTerm = document.createElement('div'); paneTerm.className = 'pane-term';
  workspace.appendChild(paneTerm);
  document.getElementById('workspaces').appendChild(workspace);

  // CRITICAL: make workspace visible BEFORE opening the terminal so xterm.js can measure
  // its container correctly. If we open into a display:none container, xterm gets 0x0
  // dimensions and never recovers — the "black screen on 2nd session" bug.
  for (const [_id, t] of tabs) {
    t.workspace.classList.remove('active');
    t.tabEl.classList.remove('active');
  }
  workspace.classList.add('active');
  tabEl.classList.add('active');

  const term = new Terminal({
    fontFamily: settings.fontFamily, fontSize: settings.fontSize,
    lineHeight: settings.lineHeight, fontWeight: settings.fontWeight,
    theme: settings.theme, cursorBlink: true, scrollback: 5000,
    allowProposedApi: true,
  });
  const fit = new FitAddon();
  const searchAddon = new SearchAddon();
  term.loadAddon(fit); term.loadAddon(new WebLinksAddon()); term.loadAddon(searchAddon);
  term.open(paneTerm);
  // Now that the container is visible AND opened, fit it and force a repaint
  requestAnimationFrame(() => {
    try {
      fit.fit();
      if (term.rows > 0) term.refresh(0, term.rows - 1);
      console.log('[ShellSync] New tab created:', tabId, '| cols:', term.cols, '| rows:', term.rows);
    } catch (err) { console.error('[ShellSync] Initial fit/refresh failed:', err); }
  });

  const cleanup = [];
  const entry = {
    term, fit, searchAddon, workspace, tabEl, sessionId, cleanup,
    paneTerm, sftpReady: false, session,
    localFontSize: settings.fontSize, connected: false,
  };
  tabs.set(tabId, entry);

  attachTerminalUX(entry, paneTerm);
  setActiveTab(tabId);
  connectTab(entry, session);
}

function attachTerminalUX(entry, container) {
  // Clicking anywhere on the terminal container should focus the terminal.
  // xterm normally handles this, but if focus was stolen by a hidden overlay,
  // an explicit .focus() ensures it comes back.
  container.addEventListener('mousedown', () => {
    try { entry.term.focus(); } catch {}
  });
  entry.term.onSelectionChange(() => {
    if (!settings.copyOnSelect) return;
    const sel = entry.term.getSelection();
    if (sel) navigator.clipboard.writeText(sel).catch(()=>{});
  });

  // Intercept Ctrl+V / Cmd+V paste at the DOM level, BEFORE xterm's own
  // paste handler runs, so we can route multi-line pastes through the
  // confirm dialog. Using capture phase + preventDefault + stopPropagation
  // stops xterm from also sending the paste on its own.
  //
  // xterm's <textarea>-based helper is where paste events actually land, so
  // we attach at the container and use capture to beat xterm to it.
  container.addEventListener('paste', async (e) => {
    if (!e.clipboardData) return;
    const text = e.clipboardData.getData('text');
    if (!text) return;
    e.preventDefault();
    e.stopPropagation();
    await sendPasteToShell(entry, text);
  }, true); // capture = true

  container.addEventListener('contextmenu', async (e) => {
    if (!settings.pasteOnRightClick) return;
    e.preventDefault();
    const sel = entry.term.getSelection();
    if (sel) {
      await navigator.clipboard.writeText(sel).catch(()=>{});
      entry.term.clearSelection();
    } else {
      try {
        const text = await navigator.clipboard.readText();
        if (text) await sendPasteToShell(entry, text);
      } catch {}
    }
  });
  container.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    entry.localFontSize = Math.max(8, Math.min(48,
      entry.localFontSize + (e.deltaY < 0 ? 1 : -1)));
    entry.term.options.fontSize = entry.localFontSize;
    refitTerminal(entry);
  }, { passive: false });
}

// v0.19.4: fit the terminal reliably after a size or font change.
// Prior versions did a single requestAnimationFrame → fit(). That worked
// most of the time, but xterm sometimes needs TWO paint cycles to fully
// stabilize character-cell metrics after a font-size change, especially
// at larger fonts where fractional-pixel drift is bigger. Result: the
// last visible row would clip because FitAddon computed rows with stale
// metrics.
//
// Solution: fit once immediately for the fast path, then fit AGAIN after
// a short delay to catch the case where character metrics were still
// settling. The second fit is a no-op if nothing has changed.
function refitTerminal(entry) {
  if (!entry || !entry.fit || !entry.term) return;
  const doFit = () => {
    try {
      entry.fit.fit();
      window.api.sshResize(entry.sessionId, entry.term.cols, entry.term.rows);
    } catch (err) {
      console.warn('[ShellSync] fit failed:', err);
    }
  };
  requestAnimationFrame(doFit);
  // Second pass ~50ms later — enough time for xterm to have fully remeasured
  // the new character cell size at the new font, even on slower machines.
  setTimeout(doFit, 50);
}

// --- Smart paste engine (v0.17.1) --------------------------------------
// Pasting multiple lines into an SSH shell has two failure modes if you
// just dump the bytes:
//   1. If any line takes a while to run, the next line gets typed into
//      the running command as stdin instead of running as its own shell
//      command. (v0.16.2's simple passthrough had this problem.)
//   2. If any line is `sudo something` and sudo prompts for a password,
//      the next pasted line is consumed as the password attempt.
//
// This engine fixes both by driving the paste from what the shell is
// actually doing, not from a fixed timer:
//
//   * We learn the user's shell prompt from what appears on screen.
//     Everything before the first user keystroke that ends in "$ " or
//     "# " (once the connection is idle) is captured as the prompt
//     signature. Subsequent pastes wait for that exact signature to
//     reappear before sending the next line — that's how we know the
//     shell is ready, however long the previous command took.
//
//   * When a password/passphrase prompt appears mid-paste, we pause
//     entirely, show a banner, and wait for the shell prompt to return
//     (which only happens after the user's own password + Enter).
//     Then we resume sending queued lines.
//
// Single-line pastes always go straight through — no dialog, no engine.
// Multi-line pastes always show the confirm dialog first (matching
// SolarPuTTY's "confirm multi-line paste" behavior); the engine only
// kicks in AFTER the user clicks Paste in that dialog.

const PROMPT_TAIL_RE = /(?:^|\n)[^\n]*[$#]\s*$/;         // fallback: any line ending "$ " or "# "
const PASSWORD_PROMPT_RE = /(?:^|\n)[^\n]*\b(password|passphrase)\b[^:\n]{0,60}:\s*$/i;
const PASTE_STEP_TIMEOUT_MS = 30000;   // give up on a step after 30s of no prompt return
const RESUME_DELAY_MS = 100;           // small buffer after prompt/password before next send

// ANSI-strip: paste engine matches against plain-text content, not the
// raw escape sequences bash sends for cursor/color/etc.
function stripAnsi(str) {
  return String(str)
    .replace(/\x1B\[[0-?]*[ -\/]*[@-~]/g, '')
    .replace(/\x1B\][^\x07]*(\x07|\x1B\\)/g, '')
    .replace(/\x1B[=>]/g, '');
}

// Called from onSshData for every chunk of remote output. Two jobs:
//   1. If we haven't learned this session's prompt yet, opportunistically
//      capture it once the output settles on a line ending in "$ " or "# ".
//   2. If a paste is in flight, append to its output buffer and check
//      whether the shell is ready (or a password prompt appeared) so the
//      engine can advance.
function observeSshOutput(entry, chunk) {
  entry.recentOutput = (entry.recentOutput || '') + chunk;
  // Keep only the last ~4KB so the buffer doesn't grow forever on long-lived tabs
  if (entry.recentOutput.length > 4096) {
    entry.recentOutput = entry.recentOutput.slice(-4096);
  }

  // Prompt learning — only until we have one
  if (!entry.promptSignature) {
    const clean = stripAnsi(entry.recentOutput).replace(/\r/g, '');
    // Look for the last non-empty line ending in "$ " or "# "
    const lines = clean.split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i];
      if (/[$#]\s*$/.test(l) && l.trim().length > 1) {
        entry.promptSignature = l;
        console.log('[ShellSync] Learned prompt for tab:', JSON.stringify(l));
        break;
      }
    }
  }

  // Drive the paste engine forward if one is in flight
  if (entry.pasteState) advancePaste(entry);
}

// Check the recent output to decide what the paste engine should do next.
function advancePaste(entry) {
  const ps = entry.pasteState;
  if (!ps) return;
  const clean = stripAnsi(entry.recentOutput).replace(/\r/g, '');
  const tail = clean.slice(-500); // only need the recent tail

  // Password prompt? Pause and let the user type.
  if (PASSWORD_PROMPT_RE.test(tail)) {
    if (!ps.pausedForPassword) {
      ps.pausedForPassword = true;
      const remaining = ps.lines.length - ps.index;
      updatePasteBanner(entry,
        `Paused — enter password, then press Enter. ${remaining} line${remaining === 1 ? '' : 's'} left.`,
        true);
    }
    return;
  }

  // Was paused, but the shell prompt is back? Great — resume.
  const promptBack = ps.pausedForPassword
    ? isShellReady(entry, tail)
    : isShellReady(entry, tail);

  if (promptBack) {
    ps.pausedForPassword = false;
    // Reset the output buffer so the next line's readiness check starts fresh
    entry.recentOutput = '';
    clearTimeout(ps.timeoutHandle);
    setTimeout(() => sendNextPasteLine(entry), RESUME_DELAY_MS);
  }
}

// Is the shell ready for a new command? Prefer the learned prompt signature
// (very reliable). Fall back to the generic "$ " / "# " regex.
function isShellReady(entry, tailText) {
  if (entry.promptSignature) {
    // Prompt signatures often contain the CWD, which changes as commands run.
    // Match on a suffix — the "user@host:...$ " part is stable enough.
    const sig = entry.promptSignature;
    // Try exact match first
    if (tailText.endsWith(sig)) return true;
    // Then try matching by the user@host prefix + terminal "$ " or "# "
    const userHostMatch = sig.match(/^([^\s:]+@[^\s:]+)/);
    if (userHostMatch) {
      const uh = userHostMatch[1];
      const re = new RegExp(`${uh.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\n]*[$#]\\s*$`);
      if (re.test(tailText)) return true;
    }
  }
  // Fallback: generic prompt regex
  return PROMPT_TAIL_RE.test(tailText);
}

function sendNextPasteLine(entry) {
  const ps = entry.pasteState;
  if (!ps) return;

  if (ps.index >= ps.lines.length) {
    // Done! Clean up.
    entry.pasteState = null;
    hidePasteBanner(entry);
    return;
  }

  const line = ps.lines[ps.index];
  const isLastLine = ps.index === ps.lines.length - 1;
  ps.index++;

  if (isLastLine) {
    // v0.19.7: send the last line WITH \r so it actually executes.
    // Previously we sent it without the trailing carriage return, expecting
    // the user to press Enter themselves — but the comment claiming "matches
    // SolarPuTTY behavior exactly" was wrong: SolarPuTTY DOES execute the
    // last pasted line automatically. That's the whole point of pasting a
    // multi-line script — you want it to run end-to-end. Stopping on the
    // last line was surprising: users would paste a setup script, watch
    // every line execute, then wonder why the last `docker compose up`
    // command just sat there un-executed. Now every line, including the
    // last, gets its Enter.
    window.api.sshWrite(entry.sessionId, line + '\r');
    entry.pasteState = null;
    hidePasteBanner(entry);
    return;
  }

  // Non-last line — send with \r so it executes, then wait for the shell
  // to be ready before sending the next one.
  entry.recentOutput = '';
  window.api.sshWrite(entry.sessionId, line + '\r');
  updatePasteBanner(entry,
    `Sending line ${ps.index}/${ps.lines.length}: ${line.slice(0, 60)}${line.length > 60 ? '…' : ''}`,
    false);

  // Timeout guard — if the prompt never comes back (long-running command
  // that also produces no visible completion, weird shell, etc.), let the
  // user manually resume or cancel.
  clearTimeout(ps.timeoutHandle);
  ps.timeoutHandle = setTimeout(() => {
    if (!entry.pasteState) return;
    updatePasteBanner(entry,
      `Still waiting for the shell prompt (line ${ps.index}/${ps.lines.length}). Click Cancel to stop, or press Enter in the terminal to try resuming.`,
      true);
  }, PASTE_STEP_TIMEOUT_MS);
}

function cancelSmartPaste(entry) {
  if (!entry.pasteState) return;
  clearTimeout(entry.pasteState.timeoutHandle);
  entry.pasteState = null;
  hidePasteBanner(entry);
}

// --- Paste status banner (shown while multi-line paste is in flight) ---
function updatePasteBanner(entry, msg, showCancelBtn) {
  let banner = entry.workspace.querySelector('.paste-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.className = 'paste-banner';
    const iconHtml = window.icon ? `<span class="icon-wrap">${window.icon('clipboard', 16)}</span>` : '';
    banner.innerHTML = `${iconHtml}<span class="msg"></span>`;
    const btn = document.createElement('button');
    btn.textContent = 'Cancel';
    btn.onclick = () => cancelSmartPaste(entry);
    banner.appendChild(btn);
    entry.workspace.appendChild(banner);
  }
  banner.querySelector('.msg').textContent = msg;
  const btn = banner.querySelector('button');
  if (btn) btn.style.display = showCancelBtn ? '' : '';  // always visible; showCancelBtn kept for future use
}
function hidePasteBanner(entry) {
  const banner = entry.workspace.querySelector('.paste-banner');
  if (banner) banner.remove();
}

// Central paste router. Called from both Ctrl+V (DOM paste event) and
// right-click paste. Single-line pastes go straight through. Multi-line
// pastes show the preview dialog, then feed the smart engine.
// v0.19.8: detect pastes that MUST be sent as one atomic chunk because
// splitting them by newline would break them. The smart line-by-line engine
// is great for sequences of independent commands, but it fights against:
//
//   1. Heredocs: `cat > file <<EOF\n...\nEOF`. After the first line, bash is
//      in heredoc mode showing `>` as a continuation prompt — the smart
//      engine doesn't recognize `>` as "ready for next command" and gets
//      stuck waiting forever.
//   2. Line continuations with trailing backslash: `foo \\\n  --bar \\\n baz`.
//      Each `\` + newline means "this is still the same command" — splitting
//      runs each half-command separately.
//   3. Unclosed quotes spanning lines: `echo "hello\nworld"` as literal
//      multi-line string. Splitting would execute `echo "hello` as its own
//      broken command.
//
// For any of these, bail out of the smart engine and dump the whole text
// through sshWrite as one chunk — bash's readline handles embedded newlines
// in pasted input correctly, which is how SolarPuTTY handles everything.
function needsAtomicPaste(text) {
  // Heredoc: a `<<` (optionally `<<-`) followed by an optionally-quoted word.
  // Only trigger if there's content AFTER the heredoc opener (would be a
  // single-line paste otherwise and never reach this function).
  if (/<<-?\s*(['"]?)[A-Za-z_][A-Za-z0-9_]*\1/.test(text)) return true;

  // Line continuation: a `\` immediately before a newline.
  if (/\\\n/.test(text)) return true;

  // Unbalanced single or double quotes across the whole paste. Not perfect
  // (doesn't understand escapes inside quotes), but good enough to catch
  // obvious multi-line strings.
  const singleQuotes = (text.match(/(?<!\\)'/g) || []).length;
  const doubleQuotes = (text.match(/(?<!\\)"/g) || []).length;
  if (singleQuotes % 2 !== 0 || doubleQuotes % 2 !== 0) return true;

  return false;
}

async function sendPasteToShell(entry, text) {
  if (!text) return;
  const normalized = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const trimmed = normalized.replace(/\n+$/, '');
  const lineCount = trimmed.split('\n').filter(l => l.length > 0 || true).length;

  if (lineCount <= 1) {
    // Single line — send as-is; no engine needed.
    window.api.sshWrite(entry.sessionId, normalized);
    return;
  }

  // Multi-line — preview first.
  const sessionName = entry.session && entry.session.name;
  const finalText = await window.showPasteConfirmDialog({
    text: trimmed,
    lineCount,
    sessionName,
  });
  if (finalText === null) return; // user cancelled

  // v0.19.8: if the paste contains heredocs, line continuations, or unclosed
  // quotes, the smart line-by-line engine would break it. Send atomically.
  if (needsAtomicPaste(finalText)) {
    cancelSmartPaste(entry);
    // Preserve interior newlines; ensure a trailing newline so the LAST
    // command still executes (matches the v0.19.7 behavior for the smart
    // engine's last line).
    let atomic = finalText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    if (!atomic.endsWith('\n')) atomic += '\n';
    // Bash's readline treats \r as "execute this line" during a paste; use
    // \r rather than \n for the embedded line terminators.
    atomic = atomic.replace(/\n/g, '\r');
    window.api.sshWrite(entry.sessionId, atomic);
    return;
  }

  // Kick off the smart engine.
  const lines = finalText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  // Drop trailing empty lines from the paste, but keep interior blank lines
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  if (lines.length === 0) return;

  if (lines.length === 1) {
    // Preview only had one line after all — send directly.
    window.api.sshWrite(entry.sessionId, lines[0]);
    return;
  }

  // Cancel any paste already in flight on this tab (rare, but be safe)
  cancelSmartPaste(entry);

  entry.pasteState = {
    lines,
    index: 0,
    pausedForPassword: false,
    timeoutHandle: null,
  };
  entry.recentOutput = ''; // fresh slate for prompt detection

  updatePasteBanner(entry, `Preparing paste... (${lines.length} lines)`, true);
  sendNextPasteLine(entry);
}

function connectTab(entry, session) {
  const { term, fit, sessionId, cleanup } = entry;
  entry.connected = false;
  entry.tabEl.classList.add('disconnected');
  const oldBanner = entry.workspace.querySelector('.reconnect-banner');
  if (oldBanner) oldBanner.remove();

  term.writeln(`\r\n\x1b[36mConnecting to ${session.username}@${session.host}:${session.port}...\x1b[0m\r\n`);
  fit.fit();

  window.api.sshConnect({
    sessionId, savedSessionId: session.id,
    host: session.host, port: session.port,
    username: session.username,
    keyPath: session.keyPath || null,
    // v0.19.25: pass the jump host id so main can chain the connection
    jumpSessionId: session.jumpSessionId || null,
    cols: term.cols, rows: term.rows,
  }).then(res => {
    if (!res.ok) {
      term.writeln(`\r\n\x1b[31mConnection failed: ${res.error}\x1b[0m`);
      showReconnectBanner(entry, `Connection failed: ${res.error}`);
      updateConnectionStatus();
      renderSessionTree();
      return;
    }
    entry.connected = true;
    entry.tabEl.classList.remove('disconnected');
    updateConnectionStatus();
    renderSessionTree();

    cleanup.push(window.api.onSshData(sessionId, (d) => {
      term.write(d);
      // Feed incoming data to the paste engine and prompt learner. Both
      // are no-ops when nothing's in flight — cheap to always call.
      observeSshOutput(entry, d);
      // v0.19.34: watch for sudo prompts and auto-fill if this session
      // has the toggle on and a saved sudo password. Safe + opt-in.
      observeSudoPrompt(entry, d);
    }));
    cleanup.push(window.api.onSshClose(sessionId, () => {
      term.writeln('\r\n\x1b[33m*** Connection closed ***\x1b[0m');
      entry.connected = false;
      entry.tabEl.classList.add('disconnected');
      cancelSmartPaste(entry);
      updateConnectionStatus();
      renderSessionTree();
      showReconnectBanner(entry, 'Connection closed');
      if (activeTabId === getTabIdFor(entry)) stopStatsPolling();
    }));
    cleanup.push(window.api.onSftpReady(sessionId, () => {
      entry.sftpReady = true;
      if (activeTabId === getTabIdFor(entry)) {
        attachFileBrowserToActive();
        startStatsPolling();
      }
    }));
    cleanup.push(window.api.onSftpError(sessionId, (msg) => setTransferStatus('SFTP error: ' + msg)));
    cleanup.push(window.api.onSftpProgress(sessionId, (p) => {
      const pct = p.total ? Math.floor(p.sent / p.total * 100) : 0;
      const dir = p.direction === 'up' ? '↑' : '↓';
      setTransferStatus(`${dir} ${p.name}`, pct);
    }));
    // xterm's onData/onResize are additive — each call to onData attaches
    // ANOTHER listener alongside any previous ones, and returns a disposable
    // to remove it. reconnectTab flushes `cleanup` and calls connectTab
    // again on the same terminal instance, so if we don't push these
    // disposables into cleanup, reconnecting stacks a second onData handler
    // and every subsequent keystroke gets sent to the SSH stream twice.
    // After two reconnects: three times. And so on. That was the "typing
    // duplicates every character" bug — bash saw each keystroke N times.
    const dataSub = term.onData(d => {
      // v0.19.27: Broadcast — if THIS tab is a member of the broadcast
      // group, mirror every keystroke to every live member. Otherwise
      // just write to this session's own stream.
      if (broadcastGroup.has(sessionId) && broadcastGroup.size > 1) {
        for (const peerId of broadcastGroup) {
          try { window.api.sshWrite(peerId, d); } catch {}
        }
      } else {
        window.api.sshWrite(sessionId, d);
      }
    });
    cleanup.push(() => dataSub.dispose());
    const resizeSub = term.onResize(({ cols, rows }) => window.api.sshResize(sessionId, cols, rows));
    cleanup.push(() => resizeSub.dispose());
  });
}

function setTransferStatus(text, percent) {
  const el = document.getElementById('transfer-status');
  if (!text) { el.innerHTML = ''; return; }
  const bar = percent != null
    ? `<div class="progress-bar"><div class="progress-fill" style="width:${percent}%"></div></div><span>${percent}%</span>`
    : '';
  el.innerHTML = `<span>${escapeHtml(text)}</span>${bar}`;
}

function showReconnectBanner(entry, msg) {
  if (entry.workspace.querySelector('.reconnect-banner')) return;
  const banner = document.createElement('div');
  banner.className = 'reconnect-banner';
  banner.innerHTML = `<span>${escapeHtml(msg)}</span>`;
  const btn = document.createElement('button');
  btn.innerHTML = `${window.icon('rotate-cw', 14)} Reconnect`;
  btn.onclick = () => { banner.remove(); reconnectTab(getTabIdFor(entry)); };
  banner.appendChild(btn);
  entry.workspace.appendChild(banner);
}


function getTabIdFor(entry) {
  for (const [id, t] of tabs) if (t === entry) return id;
  return null;
}

// Launches an RDP session via the main process, which spawns mstsc.exe.
// There's no tab, no xterm — mstsc opens its own native Windows window,
// which is what admins expect and what security teams approve of.
async function openRdpSession(session) {
  session.lastConnected = Date.now();
  await window.api.setSessions(savedSessions);
  renderSessionTree();
  showToast(`Launching RDP to ${session.name}...`);
  const result = await window.api.rdpLaunch(session);
  if (!result || !result.ok) {
    alert(`Failed to launch RDP session: ${result && result.error || 'unknown error'}`);
  }
}

function reconnectTab(tabId) {
  const t = tabs.get(tabId); if (!t) return;
  t.cleanup.forEach(fn => fn && fn());
  t.cleanup = [];
  window.api.sshDisconnect(t.sessionId);
  cancelSmartPaste(t);
  t.sftpReady = false;
  t.promptSignature = null; // re-learn prompt on reconnect
  t.recentOutput = '';
  connectTab(t, t.session);
}

// Attach the shared file browser to the currently-active tab
let fileBrowserGeneration = 0; // guards against overlapping async attach calls racing each other

async function attachFileBrowserToActive() {
  const body = document.getElementById('file-panel-body');
  const t = tabs.get(activeTabId);
  const myGeneration = ++fileBrowserGeneration;

  if (!t) {
    body.innerHTML = '<div class="fp-empty">Connect to a session to browse files.</div>';
    if (sharedFileBrowser) { sharedFileBrowser.dispose(); sharedFileBrowser = null; }
    return;
  }
  if (!t.sftpReady) {
    body.innerHTML = '<div class="fp-empty">Establishing SFTP channel...</div>';
    if (sharedFileBrowser) { sharedFileBrowser.dispose(); sharedFileBrowser = null; }
    return;
  }
  // Rebuild for the new tab
  if (sharedFileBrowser) { sharedFileBrowser.dispose(); sharedFileBrowser = null; }
  body.innerHTML = '';
  // createFileBrowser is async — MUST await it before storing/using the result,
  // otherwise sharedFileBrowser ends up holding a Promise instead of the
  // { refresh, dispose } object, and any later call to .dispose() throws
  // "sharedFileBrowser.dispose is not a function". That thrown error was
  // aborting the rest of setActiveTab() mid-execution, which is why stats,
  // files, and terminal focus all stopped updating for the 2nd/3rd tab.
  try {
    const browser = await window.createFileBrowser(t.sessionId, body,
      (msg, pct) => setTransferStatus(msg, pct));
    // If the user switched tabs again while this was loading, discard the
    // stale result instead of overwriting whatever the newer call set up.
    if (myGeneration !== fileBrowserGeneration) {
      if (browser && browser.dispose) browser.dispose();
      return;
    }
    sharedFileBrowser = browser;
  } catch (err) {
    console.error('[ShellSync] createFileBrowser failed:', err);
    body.innerHTML = '<div class="fp-empty">Failed to load file browser.</div>';
  }
}

function setActiveTab(tabId) {
  activeTabId = tabId;
  hideSearchBar();
  for (const [id, t] of tabs) {
    const active = id === tabId;
    t.tabEl.classList.toggle('active', active);
    t.workspace.classList.toggle('active', active);
    if (active) {
      // Defer to next frame so xterm remeasures after the container becomes visible
      requestAnimationFrame(() => {
        try {
          t.fit.fit();
          if (t.connected) window.api.sshResize(t.sessionId, t.term.cols, t.term.rows);
          // Force a full repaint. fit() alone can recompute correct cols/rows
          // without actually redrawing the buffer on screen after a terminal
          // was hidden (display:none) while data streamed in — this is a
          // known xterm.js gotcha. refresh() forces every row to redraw.
          if (t.term.rows > 0) t.term.refresh(0, t.term.rows - 1);
          t.term.focus();
          console.log('[ShellSync] Tab activated:', tabId, '| cols:', t.term.cols, '| rows:', t.term.rows);
        } catch (err) { console.error('[ShellSync] setActiveTab refit/refresh failed:', err); }
      });
    }
  }
  attachFileBrowserToActive();
  const t = tabs.get(tabId);
  if (t && t.connected) startStatsPolling();
  else stopStatsPolling();
  updateConnectionStatus();
  renderSessionTree();
  // v0.19.27: re-render broadcast warning bar for the new active tab
  updateBroadcastWarningBar();
}

function closeTab(tabId) {
  const t = tabs.get(tabId); if (!t) return;
  // Cancel any in-flight multi-line paste first — otherwise its 30s timeout
  // holds a reference to the (about-to-be-detached) workspace and entry,
  // leaking that memory for half a minute per orphaned paste.
  cancelSmartPaste(t);
  t.cleanup.forEach(fn => fn && fn());
  window.api.sshDisconnect(t.sessionId);
  t.term.dispose();
  t.workspace.remove();
  t.tabEl.remove();
  tabs.delete(tabId);
  // v0.19.27: drop the closed tab from the broadcast group so we don't
  // try to write to a dead stream
  if (broadcastGroup.has(t.sessionId)) {
    broadcastGroup.delete(t.sessionId);
    updateBroadcastUI();
  }
  renderSessionTree();
  if (activeTabId === tabId) {
    const next = tabs.keys().next().value;
    if (next) setActiveTab(next);
    else {
      activeTabId = null;
      attachFileBrowserToActive();
      stopStatsPolling();
      document.getElementById('stats-panel').classList.add('hidden');
      updateConnectionStatus();
    }
  }
}

function applySettingsToAllTerminals() {
  for (const t of tabs.values()) {
    t.term.options.fontFamily = settings.fontFamily;
    t.term.options.fontSize = settings.fontSize;
    t.term.options.lineHeight = settings.lineHeight;
    t.term.options.fontWeight = settings.fontWeight;
    t.term.options.theme = settings.theme;
    t.localFontSize = settings.fontSize;
    // v0.19.4: use the shared refit helper so the last row doesn't clip
    // after a font-size change. See refitTerminal() for why we fit twice.
    refitTerminal(t);
  }
}

function updateConnectionStatus() {
  const dot = document.getElementById('status-dot');
  const text = document.getElementById('status-text');
  const t = tabs.get(activeTabId);
  if (!t) {
    dot.className = 'status-dot';
    text.textContent = 'No session';
  } else if (t.connected) {
    dot.className = 'status-dot connected';
    text.textContent = `${t.session.username}@${t.session.host}`;
  } else {
    dot.className = 'status-dot disconnected';
    text.textContent = `${t.session.name} — disconnected`;
  }
}

// --- Migration dialog (v0.9 upgrade) ------------------------------------
function bindMigrationDialog() {
  document.getElementById('mig-later').onclick = () =>
    document.getElementById('migration-dialog').classList.add('hidden');
  document.getElementById('mig-upgrade').onclick = async () => {
    const btn = document.getElementById('mig-upgrade');
    btn.disabled = true;
    btn.textContent = 'Encrypting...';
    const r = await window.api.migrationRun();
    if (!r || !r.ok) {
      alert('Migration failed: ' + (r && r.error ? r.error : 'unknown error'));
      btn.disabled = false;
      btn.innerHTML = window.icon('key', 14) + ' Encrypt Now';
      return;
    }
    // Reload sessions from the (now-encrypted) store
    savedSessions = ((await window.api.getSessions()) || []).map(migrateSession);
    renderSessionTree();
    document.getElementById('migration-dialog').classList.add('hidden');
    setTimeout(() => alert(
      `✓ ${savedSessions.length} sessions encrypted.\n\n` +
      `A backup of the old file was saved to:\n${r.backupPath}\n\n` +
      `You can delete that backup once you're sure everything works.`
    ), 200);
  };
}

function showMigrationDialog(status) {
  const dlg = document.getElementById('migration-dialog');
  document.getElementById('mig-plain-count').textContent = status.plainCount;
  const upgradeBtn = document.getElementById('mig-upgrade');
  if (!status.encryptionAvailable) {
    document.getElementById('mig-warn').classList.remove('hidden');
    upgradeBtn.disabled = true;
    upgradeBtn.title = 'OS encryption (DPAPI) is not available on this system.';
  }
  dlg.classList.remove('hidden');
}

// --- Host key verification prompts (TOFU / mismatch) --------------------
function bindHostVerify() {
  window.api.onHostVerifyPrompt((data) => {
    if (data.isMismatch) showMismatchDialog(data);
    else showTofuDialog(data);
  });

  // TOFU buttons
  document.getElementById('tofu-cancel').onclick = () => resolveHostVerify(false, false);
  document.getElementById('tofu-trust-once').onclick = () => resolveHostVerify(true, false);
  document.getElementById('tofu-trust').onclick = () => resolveHostVerify(true, true);

  // Mismatch buttons (require typing "yes" to enable Override)
  const mmConfirm = document.getElementById('mm-confirm');
  const mmOverride = document.getElementById('mm-override');
  mmConfirm.oninput = () => {
    mmOverride.disabled = mmConfirm.value.trim().toLowerCase() !== 'yes';
  };
  document.getElementById('mm-cancel').onclick = () => resolveHostVerify(false, false);
  mmOverride.onclick = () => {
    if (mmOverride.disabled) return;
    resolveHostVerify(true, true); // replace the trusted key
  };
}

let pendingPromptId = null;

function showTofuDialog(data) {
  pendingPromptId = data.promptId;
  document.getElementById('tofu-host').textContent = `${data.host}:${data.port}`;
  document.getElementById('tofu-keytype').textContent = data.keyType;
  document.getElementById('tofu-fp').textContent = data.fingerprint;
  document.getElementById('tofu-dialog').classList.remove('hidden');
}

function showMismatchDialog(data) {
  pendingPromptId = data.promptId;
  document.getElementById('mm-host').textContent = `${data.host}:${data.port}`;
  document.getElementById('mm-old-fp').textContent = data.existingFingerprint;
  document.getElementById('mm-old-date').textContent = data.existingFirstSeen
    ? new Date(data.existingFirstSeen).toLocaleString() : '(unknown)';
  document.getElementById('mm-new-fp').textContent = data.fingerprint;
  document.getElementById('mm-new-type').textContent = data.keyType;
  document.getElementById('mm-confirm').value = '';
  document.getElementById('mm-override').disabled = true;
  document.getElementById('mismatch-dialog').classList.remove('hidden');
}

function resolveHostVerify(accept, remember) {
  if (!pendingPromptId) return;
  window.api.hostVerifyRespond(pendingPromptId, accept, remember);
  pendingPromptId = null;
  document.getElementById('tofu-dialog').classList.add('hidden');
  document.getElementById('mismatch-dialog').classList.add('hidden');
}

// --- Known Hosts manager (in Settings) ----------------------------------
function bindKnownHostsUi() {
  // Refresh list every time the Settings dialog opens
  const settingsBtn = document.getElementById('open-settings-btn');
  const originalOnClick = settingsBtn.onclick;
  settingsBtn.onclick = (e) => {
    if (originalOnClick) originalOnClick(e);
    refreshKnownHostsList();
  };

  document.getElementById('kh-import-btn').onclick = async () => {
    const r = await window.api.knownHostsImportOpenSsh();
    if (!r.ok) { alert('Import failed: ' + (r.error || 'unknown')); return; }
    showToast(r.imported > 0
      ? `Imported ${r.imported} host key${r.imported === 1 ? '' : 's'}`
      : 'No new hosts to import (all already trusted or file is empty)');
    refreshKnownHostsList();
  };
  document.getElementById('kh-remove-all').onclick = async () => {
    const ok = await window.showConfirmDialog({
      title: 'Remove All Trusted Hosts',
      message: 'You will be re-prompted to verify the host key the next time you connect to each server.',
      confirmLabel: 'Remove All', danger: true,
    });
    if (!ok) return;
    const r = await window.api.knownHostsRemoveAll();
    showToast(`Removed ${r.removed} host key${r.removed === 1 ? '' : 's'}`);
    refreshKnownHostsList();
  };
}

async function refreshKnownHostsList() {
  const list = document.getElementById('kh-list');
  const hosts = await window.api.knownHostsList();
  if (!hosts || hosts.length === 0) {
    list.innerHTML = '<div class="kh-empty">No trusted hosts yet.</div>';
    return;
  }
  list.innerHTML = '';
  hosts.sort((a, b) => a.hostname.localeCompare(b.hostname) || a.port - b.port);
  hosts.forEach(h => {
    const row = document.createElement('div');
    row.className = 'kh-row';
    const fpShort = h.keyFingerprint.length > 24
      ? h.keyFingerprint.substring(0, 24) + '…' : h.keyFingerprint;
    row.innerHTML = `
      <div class="kh-info">
        <div class="kh-host">${escapeHtml(h.hostname)}<span class="kh-port">:${h.port}</span></div>
        <div class="kh-meta">
          <span class="kh-type">${escapeHtml(h.keyType)}</span>
          <span class="kh-fp" title="${escapeHtml(h.keyFingerprint)}">${escapeHtml(fpShort)}</span>
          <span class="kh-source">${escapeHtml(h.source)}</span>
          <span class="kh-date">${new Date(h.firstSeen).toLocaleDateString()}</span>
        </div>
      </div>
      <button class="kh-remove" title="Remove trust">${window.icon('trash', 14)}</button>
    `;
    row.querySelector('.kh-remove').onclick = async () => {
      const ok = await window.showConfirmDialog({
        title: 'Stop Trusting Host',
        message: `Stop trusting ${h.hostname}:${h.port}? You'll be re-prompted to verify its key next time you connect.`,
        confirmLabel: 'Remove',
      });
      if (!ok) return;
      await window.api.knownHostsRemove(h.hostname, h.port);
      refreshKnownHostsList();
    };
    list.appendChild(row);
  });
}

// --- Toast (unobtrusive top-right notification) ------------------------
function showToast(message, kind, durationMs) {
  let toast = document.getElementById('shellsync-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'shellsync-toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.className = 'toast' + (kind === 'error' ? ' toast-error' : '');
  toast.classList.add('visible');
  clearTimeout(toast._hideTimer);
  toast._hideTimer = setTimeout(() => toast.classList.remove('visible'), durationMs || 4200);
}

// --- App Login (simple launch gate) --------------------------------------
// Deliberately minimal: one password, checked once at launch. No idle timer,
// no auto-relock, no interaction whatsoever with session password encryption
// (DPAPI keeps working the same regardless of this feature's state).
function bindLoginScreen() {
  const submit = async () => {
    const pw = document.getElementById('login-password').value;
    // v0.20.0: 2FA code (empty if not required)
    const codeField = document.getElementById('login-code');
    const code = codeField && !codeField.classList.contains('hidden')
      ? codeField.value.trim()
      : '';
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    let r;
    try {
      r = await window.api.loginVerify(pw, code);
    } catch (err) {
      console.error('[ShellSync] loginVerify threw:', err);
      errEl.textContent = 'Something went wrong. Please try again.';
      errEl.classList.remove('hidden');
      return;
    }
    if (!r || !r.ok) {
      errEl.textContent = (r && r.error) || 'Incorrect password.';
      errEl.classList.remove('hidden');
      // Don't clear the password field if the error was a 2FA code mismatch —
      // the user's password was right, let them keep it and just fix the code.
      const msg = (r && r.error || '').toLowerCase();
      if (!/2fa|6-digit|code/i.test(msg)) {
        document.getElementById('login-password').value = '';
        document.getElementById('login-password').focus();
      } else {
        if (codeField) { codeField.value = ''; codeField.focus(); }
      }
      return;
    }
    hideLoginScreen();
  };
  document.getElementById('login-btn').onclick = submit;
  document.getElementById('login-password').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
  });
  // v0.20.0: Enter in the 2FA code field submits too
  const codeField = document.getElementById('login-code');
  if (codeField) codeField.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
  });
  // v0.19.39: Close button on the login screen — the title-bar close is
  // hidden until App Login is passed, so we provide our own top-right X.
  const closeBtn = document.getElementById('login-close-btn');
  if (closeBtn) closeBtn.onclick = () => window.api.winClose();
}

async function showLoginScreen() {
  document.getElementById('login-logo').innerHTML = LOGO_SVG;
  const pwField = document.getElementById('login-password');
  pwField.value = '';
  pwField.setAttribute('tabindex', '0');
  document.getElementById('login-error').classList.add('hidden');
  // v0.20.0: ask main whether 2FA is enabled; show/hide the code field accordingly.
  const codeField = document.getElementById('login-code');
  if (codeField) {
    codeField.value = '';
    codeField.classList.add('hidden');
    try {
      const st = await window.api.loginStatus();
      if (st && st.twoFactorEnabled) codeField.classList.remove('hidden');
    } catch {}
  }
  document.getElementById('login-screen').classList.remove('hidden');
  setTimeout(() => pwField.focus(), 100);
}
function hideLoginScreen() {
  const pwField = document.getElementById('login-password');
  pwField.setAttribute('tabindex', '-1');
  pwField.blur();
  document.getElementById('login-screen').classList.add('hidden');
}

function bindAppLoginUi() {
  // Refresh the Settings section every time Settings opens
  const settingsBtn = document.getElementById('open-settings-btn');
  const original = settingsBtn.onclick;
  settingsBtn.onclick = (e) => {
    if (original) original(e);
    refreshAppLoginUi();
  };

  const newPw = document.getElementById('al-new');
  const newPwConfirm = document.getElementById('al-new-confirm');
  const enableBtn = document.getElementById('al-enable-btn');
  const validate = () => {
    enableBtn.disabled = !(newPw.value.length >= 4 && newPw.value === newPwConfirm.value);
  };
  newPw.oninput = validate;
  newPwConfirm.oninput = validate;
  enableBtn.onclick = async () => {
    const r = await window.api.loginEnable(newPw.value);
    if (!r.ok) { alert('Enable failed: ' + r.error); return; }
    showToast('App Login enabled — you\'ll be asked for this password next time ShellSync starts.');
    newPw.value = ''; newPwConfirm.value = ''; validate();
    refreshAppLoginUi();
  };

  document.getElementById('al-disable-btn').onclick = async () => {
    const pw = await window.showPromptDialog({
      title: 'Disable App Login',
      message: 'Enter your current App Login password to confirm.',
      placeholder: 'Current password',
    });
    if (pw === null) return; // cancelled
    const r = await window.api.loginDisable(pw);
    if (!r.ok) { alert('Disable failed: ' + r.error); return; }
    showToast('App Login disabled.');
    refreshAppLoginUi();
  };
}

async function refreshAppLoginUi() {
  const s = await window.api.loginStatus();
  const statusRow = document.getElementById('al-status-row');
  const enablePanel = document.getElementById('al-enable-panel');
  const managePanel = document.getElementById('al-manage-panel');

  if (s.enabled) {
    statusRow.querySelector('.mp-status-text').innerHTML =
      `<strong style="color:var(--success)">ENABLED</strong> — asked at every launch`;
    enablePanel.classList.add('hidden');
    managePanel.classList.remove('hidden');
    // v0.20.0: refresh the 2FA buttons when the manage panel becomes visible
    if (typeof refreshTfaButtons === 'function') refreshTfaButtons();
  } else {
    statusRow.querySelector('.mp-status-text').innerHTML =
      `<strong style="color:var(--text-3)">Not enabled</strong>`;
    enablePanel.classList.remove('hidden');
    managePanel.classList.add('hidden');
  }
  hydrateIcons(statusRow);
}

window.addEventListener('resize', () => {
  const t = tabs.get(activeTabId);
  if (t) {
    t.fit.fit();
    window.api.sshResize(t.sessionId, t.term.cols, t.term.rows);
  }
});

// --- Auto-lock after inactivity (v0.19.0) ------------------------------
// When App Login is enabled, re-shows the lock screen after N minutes of no
// user activity. SSH sessions themselves keep running in the background —
// only the UI is gated. Unlocking picks up right where you left off.
//
// "Activity" = mouse move, mouse click, key press, or terminal I/O. Terminal
// output from a remote server does NOT count (we don't want a chatty log
// stream from a server to prevent auto-lock forever).

// v0.19.1: timeout comes from settings.autoLockMinutes. 0 disables auto-lock
// entirely (App Login still gates initial launch, but the app never re-locks
// during a session).
let autoLockTimer = null;
let autoLockEnabled = false;    // set true after successful login IF App Login is enabled

function armAutoLock() {
  if (!autoLockEnabled) return;
  if (autoLockTimer) { clearTimeout(autoLockTimer); autoLockTimer = null; }

  const minutes = Number(settings.autoLockMinutes);
  if (!minutes || minutes <= 0) return; // 0 = never lock

  autoLockTimer = setTimeout(() => {
    console.log('[ShellSync] Auto-lock triggered after', minutes, 'minutes idle');
    showLoginScreen();
  }, minutes * 60 * 1000);
}

function bindAutoLockActivity() {
  // Any of these events counts as "user is still here"
  ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart'].forEach(ev => {
    window.addEventListener(ev, armAutoLock, { passive: true, capture: true });
  });
}

// Called from the login screen once the App Login password is verified —
// if App Login is enabled, arm the auto-lock timer from that moment on.
async function enableAutoLockIfNeeded() {
  const s = await window.api.loginStatus();
  if (s && s.enabled) {
    autoLockEnabled = true;
    bindAutoLockActivity();
    armAutoLock();
    const m = Number(settings.autoLockMinutes);
    console.log('[ShellSync] Auto-lock armed:', m > 0 ? `${m} minutes` : 'disabled (0 = never)');
  }
}

// v0.19.1: called from the Settings dialog when the user changes the
// auto-lock timeout. Re-arms with the new value (or cancels if set to 0).
function refreshAutoLockAfterSettingChange() {
  if (!autoLockEnabled) return; // App Login not on — nothing to re-arm
  if (autoLockTimer) { clearTimeout(autoLockTimer); autoLockTimer = null; }
  armAutoLock();
}

// --- Saved commands (v0.19.9) ------------------------------------------
// Per-session command snippets. Right-click a session → "Saved commands..."
// opens a dialog listing them. Clicking a snippet's title opens the standard
// multi-line paste preview with the command pre-filled — user can tweak it
// and confirm to run through the smart paste engine (same path as any paste,
// so heredocs, auto-execute-last-line, etc. all work).
//
// Snippets live on the session object (session.savedCommands) and persist
// through the normal sessions.json save path.

let scDialogSession = null;      // which session the "Saved commands" dialog is showing
let scEditingSnippetId = null;   // null when creating new, snippet id when editing

function openSavedCommandsDialog(session) {
  scDialogSession = session;
  document.getElementById('sc-session-name').textContent = session.name;
  renderSnippetsList();
  document.getElementById('saved-commands-dialog').classList.remove('hidden');
}

function closeSavedCommandsDialog() {
  document.getElementById('saved-commands-dialog').classList.add('hidden');
  scDialogSession = null;
}

function renderSnippetsList() {
  const container = document.getElementById('sc-list');
  if (!scDialogSession) return;
  const snippets = scDialogSession.savedCommands || [];
  if (snippets.length === 0) {
    container.innerHTML = '<div class="sc-empty">No saved commands yet. Click "+ New command" to add one.</div>';
    return;
  }
  container.innerHTML = '';
  snippets.forEach((snip, idx) => {
    // First non-empty line is the preview — show up to ~70 chars
    const firstLine = (snip.command || '').split('\n').find(l => l.trim()) || '';
    const preview = firstLine.length > 70 ? firstLine.slice(0, 70) + '…' : firstLine;
    const lineCount = (snip.command || '').split('\n').length;
    const lineBadge = lineCount > 1 ? ` <span style="opacity:0.6">(${lineCount} lines)</span>` : '';

    // v0.19.10: disable up on first row and down on last row so you can't
    // move a snippet off either end of the list.
    const isFirst = idx === 0;
    const isLast = idx === snippets.length - 1;

    const row = document.createElement('div');
    row.className = 'sc-item';
    row.innerHTML = `
      <span class="sc-icon">${window.icon('play', 14)}</span>
      <div class="sc-meta">
        <div class="sc-name">${escapeHtml(snip.name)}${lineBadge}</div>
        <div class="sc-preview">${escapeHtml(preview)}</div>
      </div>
      <div class="sc-actions">
        <button class="sc-up" title="Move up" ${isFirst ? 'disabled' : ''}><span data-icon="chevron-up"></span></button>
        <button class="sc-down" title="Move down" ${isLast ? 'disabled' : ''}><span data-icon="chevron-down"></span></button>
        <button class="sc-edit" title="Edit"><span data-icon="edit"></span></button>
        <button class="sc-delete danger" title="Delete"><span data-icon="trash"></span></button>
      </div>
    `;
    // Click the row (except the action buttons) → run the command
    row.onclick = (e) => {
      if (e.target.closest('.sc-actions')) return;
      runSnippet(snip);
    };
    row.querySelector('.sc-up').onclick = (e) => {
      e.stopPropagation();
      if (isFirst) return;
      moveSnippet(idx, idx - 1);
    };
    row.querySelector('.sc-down').onclick = (e) => {
      e.stopPropagation();
      if (isLast) return;
      moveSnippet(idx, idx + 1);
    };
    row.querySelector('.sc-edit').onclick = (e) => {
      e.stopPropagation();
      openSnippetEditor(snip);
    };
    row.querySelector('.sc-delete').onclick = async (e) => {
      e.stopPropagation();
      const ok = await window.showConfirmDialog({
        title: 'Delete command',
        message: `Delete "${snip.name}"? This can't be undone.`,
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      scDialogSession.savedCommands = scDialogSession.savedCommands.filter(x => x.id !== snip.id);
      await window.api.setSessions(savedSessions);
      renderSnippetsList();
    };
    container.appendChild(row);
  });
  hydrateIcons(container);
}

// v0.19.10: swap two snippets in the saved-commands list and persist the
// new order. Called by the up/down arrow buttons on each row.
async function moveSnippet(fromIdx, toIdx) {
  if (!scDialogSession || !scDialogSession.savedCommands) return;
  const list = scDialogSession.savedCommands;
  if (fromIdx < 0 || toIdx < 0 || fromIdx >= list.length || toIdx >= list.length) return;
  // Simple adjacent swap (that's all the up/down buttons produce) — but
  // written to handle any index pair in case we ever add drag-to-reorder.
  const [moved] = list.splice(fromIdx, 1);
  list.splice(toIdx, 0, moved);
  await window.api.setSessions(savedSessions);
  renderSnippetsList();
}

// Run a snippet: find the active tab for this session, then feed the
// command text through the same paste pipeline a Ctrl+V would. If no tab
// is open for the session, toast and bail — user can open the session and
// try again. Keeps the behavior predictable.
async function runSnippet(snip) {
  // Look for any open tab bound to this session
  let targetEntry = null;
  for (const t of tabs.values()) {
    if (t.session && t.session.id === scDialogSession.id) {
      targetEntry = t;
      break;
    }
  }
  if (!targetEntry) {
    showToast(`Open "${scDialogSession.name}" first, then try again.`);
    return;
  }
  if (!targetEntry.connected) {
    showToast(`"${scDialogSession.name}" is not connected. Reconnect and try again.`);
    return;
  }
  // Close this dialog so the paste preview is unobstructed
  closeSavedCommandsDialog();
  // Switch to that tab so the paste preview + execution happens in view
  setActiveTab(getTabIdFor(targetEntry));
  // Feed it through sendPasteToShell — opens the preview dialog so user
  // can tweak the command before confirming, then runs through the smart
  // paste engine (handles heredocs, auto-executes last line, etc.)
  await sendPasteToShell(targetEntry, snip.command);
}

function openSnippetEditor(snip) {
  scEditingSnippetId = snip ? snip.id : null;
  document.getElementById('snippet-edit-title').innerHTML =
    `<span data-icon="${snip ? 'edit' : 'plus'}"></span> ${snip ? 'Edit command' : 'New command'}`;
  document.getElementById('snippet-name').value = snip ? snip.name : '';
  document.getElementById('snippet-command').value = snip ? snip.command : '';
  document.getElementById('snippet-edit-dialog').classList.remove('hidden');
  setTimeout(() => document.getElementById('snippet-name').focus(), 50);
  hydrateIcons(document.getElementById('snippet-edit-dialog'));
}

function closeSnippetEditor() {
  document.getElementById('snippet-edit-dialog').classList.add('hidden');
  scEditingSnippetId = null;
}

async function saveSnippetFromEditor() {
  if (!scDialogSession) return;
  const name = document.getElementById('snippet-name').value.trim();
  const command = document.getElementById('snippet-command').value;
  if (!name) {
    showToast('Give the command a name first.');
    document.getElementById('snippet-name').focus();
    return;
  }
  if (!command.trim()) {
    showToast('Command text is empty.');
    document.getElementById('snippet-command').focus();
    return;
  }
  if (!scDialogSession.savedCommands) scDialogSession.savedCommands = [];
  if (scEditingSnippetId) {
    // Updating an existing snippet
    const idx = scDialogSession.savedCommands.findIndex(x => x.id === scEditingSnippetId);
    if (idx >= 0) {
      scDialogSession.savedCommands[idx] = { ...scDialogSession.savedCommands[idx], name, command };
    }
  } else {
    // New snippet
    scDialogSession.savedCommands.push({
      id: crypto.randomUUID(),
      name,
      command,
    });
  }
  await window.api.setSessions(savedSessions);
  closeSnippetEditor();
  renderSnippetsList();
}

function bindSavedCommandsDialogs() {
  document.getElementById('sc-close').onclick = closeSavedCommandsDialog;
  document.getElementById('sc-new').onclick = () => openSnippetEditor(null);
  // v0.19.36: Backdrop-click close removed from both the Saved commands list
  // and the Edit command editor. Was catching mouseup events from
  // text-selection drags that ended outside the card.

  document.getElementById('snippet-cancel').onclick = closeSnippetEditor;
  document.getElementById('snippet-save').onclick = saveSnippetFromEditor;
}

// Call the binding once the DOM is ready — it's safe to call here since
// init() runs after DOMContentLoaded in this app.
bindSavedCommandsDialogs();

// --- Auto-updater UI (v0.19.19) ----------------------------------------
// Subscribes to the main-process updater events and renders a small toast
// banner in the bottom-right corner. Three key states shown to the user:
//   1. "Update available" — downloading now (progress bar)
//   2. "Update downloaded" — click Restart to install, or Skip this version
//   3. Error — logged to console, silent in UI (updates are opportunistic)

let _updaterBannerEl = null;
let _updaterSkippedVersionCache = ''; // from settings on load

function updaterBanner() {
  if (_updaterBannerEl) return _updaterBannerEl;
  const el = document.createElement('div');
  el.id = 'updater-banner';
  el.className = 'updater-banner hidden';
  el.innerHTML = `
    <div class="ub-head">
      <span class="ub-icon" data-icon="download"></span>
      <span class="ub-title">Update available</span>
      <button class="ub-close" title="Dismiss">&times;</button>
    </div>
    <div class="ub-body">
      <div class="ub-msg"></div>
      <div class="ub-progress hidden"><div class="ub-progress-bar"></div></div>
      <div class="ub-actions">
        <button class="ub-skip">Skip this version</button>
        <button class="ub-install btn-primary hidden"><span data-icon="refresh"></span> Restart &amp; install</button>
      </div>
    </div>
  `;
  document.body.appendChild(el);
  hydrateIcons(el);
  el.querySelector('.ub-close').onclick = () => hideUpdaterBanner();
  _updaterBannerEl = el;
  return el;
}

function showUpdaterBanner() {
  const el = updaterBanner();
  el.classList.remove('hidden');
}
function hideUpdaterBanner() {
  const el = updaterBanner();
  el.classList.add('hidden');
}

function setUpdaterState({ title, message, progress, showInstall, version }) {
  const el = updaterBanner();
  if (title) el.querySelector('.ub-title').textContent = title;
  if (message != null) el.querySelector('.ub-msg').textContent = message;
  const progEl = el.querySelector('.ub-progress');
  const barEl = el.querySelector('.ub-progress-bar');
  if (progress != null) {
    progEl.classList.remove('hidden');
    barEl.style.width = Math.max(0, Math.min(100, progress)) + '%';
  } else {
    progEl.classList.add('hidden');
  }
  const installBtn = el.querySelector('.ub-install');
  if (showInstall) {
    installBtn.classList.remove('hidden');
    installBtn.onclick = async () => {
      installBtn.disabled = true;
      await window.api.updaterInstall();
    };
  } else {
    installBtn.classList.add('hidden');
  }
  const skipBtn = el.querySelector('.ub-skip');
  skipBtn.onclick = async () => {
    if (version) {
      await window.api.updaterSkipVersion(version);
      _updaterSkippedVersionCache = version;
    }
    hideUpdaterBanner();
  };
}

function bindUpdater() {
  // If the renderer has no updater API (older preload / dev mode without
  // the bridge), do nothing silently.
  if (!window.api.updaterStatus) return;

  // Load the current skipped version from settings so we can filter
  _updaterSkippedVersionCache = (settings && settings.skippedVersion) || '';

  // v0.19.19: wire up "Check for updates now" button in Settings dialog.
  const checkBtn = document.getElementById('updates-check-now');
  const checkStatus = document.getElementById('updates-check-status');
  if (checkBtn && checkStatus) {
    checkBtn.onclick = async () => {
      checkBtn.disabled = true;
      checkStatus.textContent = 'Checking…';
      try {
        const r = await window.api.updaterCheck();
        checkStatus.textContent = friendlyUpdaterMessage(r);
      } catch (e) {
        checkStatus.textContent = friendlyUpdaterMessage({ ok: false, error: e.message });
      } finally {
        setTimeout(() => { checkBtn.disabled = false; }, 2000);
      }
    };
  }

  window.api.onUpdaterChecking(() => {
    console.log('[Updater] Checking for updates...');
  });

  window.api.onUpdaterAvailable((info) => {
    console.log('[Updater] Update available:', info);
    if (info && info.version && info.version === _updaterSkippedVersionCache) {
      console.log('[Updater] Skipping — user dismissed this version');
      return;
    }
    setUpdaterState({
      title: 'Downloading update…',
      message: `Version ${info.version} is downloading in the background.`,
      progress: 0,
      showInstall: false,
      version: info.version,
    });
    showUpdaterBanner();
  });

  window.api.onUpdaterNotAvailable((info) => {
    console.log('[Updater] Up to date:', info);
  });

  window.api.onUpdaterProgress((p) => {
    setUpdaterState({
      message: `Downloading… ${p.percent}%`,
      progress: p.percent,
    });
  });

  window.api.onUpdaterDownloaded((info) => {
    console.log('[Updater] Update downloaded:', info);
    setUpdaterState({
      title: 'Update ready to install',
      message: `Version ${info.version} is ready. Restart ShellSync to apply.`,
      progress: null,
      showInstall: true,
      version: info.version,
    });
    showUpdaterBanner();
  });

  window.api.onUpdaterError((err) => {
    console.warn('[Updater] Error:', err && err.message);
    // Silent in the UI — update failures shouldn't interrupt work. User
    // can still check manually from Settings if they care.
  });
}

// Call bindUpdater on load, after the first settings read. Defer until the
// init IIFE above has finished so `settings` is populated.
setTimeout(() => {
  try { bindUpdater(); } catch (e) { console.error('[Updater] bind failed:', e); }
}, 500);

// v0.19.20: Translate electron-updater's noisy, multi-line error dumps into
// a single friendly line. Previously a 404 response dumped its entire HTTP
// headers blob into Settings, which took over the whole panel.
function friendlyUpdaterMessage(r) {
  if (!r) return 'No response from updater.';
  if (r.ok && r.updateInfo && r.updateInfo.version) {
    return `Update available: v${r.updateInfo.version}. Downloading…`;
  }
  if (r.ok) return 'You are on the latest version.';
  const err = String(r.error || '').toLowerCase();
  if (err.includes('dev mode') || err.includes('disabled')) {
    return 'Only available in packaged builds.';
  }
  if (err.includes('latest.yml') || err.includes('cannot find') || err.includes('404')) {
    return 'No updates available (release metadata missing).';
  }
  if (err.includes('enotfound') || err.includes('getaddrinfo') || err.includes('network')) {
    return 'No network — check your connection.';
  }
  // Fallback: truncate to one short line so the UI never blows up.
  const first = String(r.error || 'Unknown error').split('\n')[0];
  return first.length > 120 ? first.slice(0, 117) + '…' : first;
}

// --- SSH Key Manager UI (v0.19.26) ---------------------------------------
// Wires up: Settings → Open SSH Keys button, the keys dialog toolbar,
// generate/import/delete/copy/deploy per row, and the per-session key
// picker in the session dialog.

function bindKeyManager() {
  const openBtn = document.getElementById('open-keys-mgr-btn');
  if (openBtn) openBtn.onclick = () => openKeysDialog();

  const closeBtn = document.getElementById('keys-close-btn');
  if (closeBtn) closeBtn.onclick = () => document.getElementById('keys-dialog').classList.add('hidden');

  const refreshBtn = document.getElementById('keys-refresh-btn');
  if (refreshBtn) refreshBtn.onclick = () => refreshKeysList();

  const genBtn = document.getElementById('keys-generate-btn');
  if (genBtn) genBtn.onclick = () => openKeysNewDialog('generate');
  const impBtn = document.getElementById('keys-import-btn');
  if (impBtn) impBtn.onclick = () => openKeysNewDialog('import');

  // New-key dialog buttons
  const newCancel = document.getElementById('keys-new-cancel-btn');
  if (newCancel) newCancel.onclick = () => document.getElementById('keys-new-dialog').classList.add('hidden');
  const newOk = document.getElementById('keys-new-ok-btn');
  if (newOk) newOk.onclick = () => submitKeysNewDialog();

  // Deploy dialog buttons
  const depCancel = document.getElementById('keys-deploy-cancel-btn');
  if (depCancel) depCancel.onclick = () => document.getElementById('keys-deploy-dialog').classList.add('hidden');
  const depOk = document.getElementById('keys-deploy-ok-btn');
  if (depOk) depOk.onclick = () => submitDeployDialog();
}

async function openKeysDialog() {
  document.getElementById('keys-dialog').classList.remove('hidden');
  await refreshKeysList();
}

let _keysCache = []; // cached list for picker population
async function refreshKeysList() {
  const list = document.getElementById('keys-list');
  if (!list) return;
  list.innerHTML = '<div class="keys-empty">Loading...</div>';
  try {
    const keys = await window.api.keysList();
    _keysCache = keys || [];
    renderKeysList(keys || []);
  } catch (e) {
    list.innerHTML = `<div class="keys-empty">Failed to list keys: ${e.message}</div>`;
  }
}

function renderKeysList(keys) {
  const list = document.getElementById('keys-list');
  if (!list) return;
  if (!keys.length) {
    list.innerHTML = '<div class="keys-empty">No keys yet. Generate one or import an existing key to get started.</div>';
    return;
  }
  list.innerHTML = '';
  for (const k of keys) {
    const row = document.createElement('div');
    row.className = 'key-row';
    row.innerHTML = `
      <span class="key-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M10.85 12.15 19 4"/><path d="m18 5 2 2"/><path d="m15 8 2 2"/></svg></span>
      <div class="key-meta">
        <div class="key-name"></div>
        <div class="key-type"></div>
        <div class="key-fp"></div>
      </div>
      <div class="key-actions">
        <button class="k-copy" title="Copy public key">⎘</button>
        <button class="k-deploy" title="Deploy to server...">↑</button>
        <button class="k-delete danger-outline" title="Delete">✕</button>
      </div>
    `;
    row.querySelector('.key-name').textContent = k.name;
    row.querySelector('.key-type').textContent = k.type || 'unknown';
    row.querySelector('.key-fp').textContent = k.fingerprint || '';
    row.querySelector('.k-copy').onclick = () => copyKeyPublic(k.name);
    row.querySelector('.k-deploy').onclick = () => openDeployDialog(k.name);
    row.querySelector('.k-delete').onclick = () => deleteKey(k.name);
    list.appendChild(row);
  }
}

async function copyKeyPublic(name) {
  const r = await window.api.keysGetPublic(name);
  if (!r.ok) { alert('Could not read public key: ' + r.error); return; }
  try {
    await navigator.clipboard.writeText(r.publicKey);
    // Light, transient feedback — reuse the toast if one exists; otherwise
    // just a quick row flash.
    flashToast(`Public key for ${name} copied to clipboard.`);
  } catch (e) {
    alert('Could not copy to clipboard: ' + e.message + '\n\nHere it is:\n\n' + r.publicKey);
  }
}

function flashToast(msg) {
  // Reuses the generic toast if one exists in the app; otherwise alert.
  if (typeof showToast === 'function') { showToast(msg, null, 2800); return; }
  // Lightweight inline fallback
  let t = document.getElementById('_keys_toast');
  if (!t) {
    t = document.createElement('div');
    t.id = '_keys_toast';
    t.style.cssText = 'position:fixed;bottom:60px;right:20px;background:var(--panel-bg);border:1px solid var(--cyan);color:var(--text-1);padding:10px 14px;border-radius:8px;z-index:2000;font-size:13px;box-shadow:0 0 12px var(--cyan-glow-soft);';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.style.display = 'none'; }, 2800);
}

async function deleteKey(name) {
  if (!confirm(`Delete key "${name}"?\n\nThis removes the private and public key files from ShellSync. Sessions that reference this key will fail to authenticate until you point them at another key or set a password.`)) return;
  const r = await window.api.keysDelete(name);
  if (!r.ok) { alert('Delete failed: ' + r.error); return; }
  await refreshKeysList();
}

// New-key dialog: used for both Generate and Import flows. mode=='generate'
// creates a fresh ed25519; mode=='import' kicks off the file-picker flow.
let _keysNewMode = 'generate';
function openKeysNewDialog(mode) {
  _keysNewMode = mode;
  const dlg = document.getElementById('keys-new-dialog');
  const title = document.getElementById('keys-new-title');
  const nameEl = document.getElementById('keys-new-name');
  const commentRow = document.getElementById('keys-new-comment-row');
  const err = document.getElementById('keys-new-error');
  if (mode === 'import') {
    title.textContent = 'Import existing key';
    nameEl.placeholder = 'my-imported-key';
    if (commentRow) commentRow.style.display = 'none';
  } else {
    title.textContent = 'Generate ed25519 key';
    nameEl.placeholder = 'my-ed25519';
    if (commentRow) commentRow.style.display = '';
  }
  nameEl.value = '';
  document.getElementById('keys-new-comment').value = '';
  err.classList.add('hidden');
  err.textContent = '';
  dlg.classList.remove('hidden');
  setTimeout(() => nameEl.focus(), 50);
}

async function submitKeysNewDialog() {
  const nameEl = document.getElementById('keys-new-name');
  const err = document.getElementById('keys-new-error');
  const name = (nameEl.value || '').trim();
  if (!name) {
    err.textContent = 'Please enter a key name.';
    err.classList.remove('hidden');
    return;
  }
  const comment = (document.getElementById('keys-new-comment').value || '').trim();
  const okBtn = document.getElementById('keys-new-ok-btn');
  okBtn.disabled = true;
  err.classList.add('hidden');
  try {
    let r;
    if (_keysNewMode === 'import') {
      r = await window.api.keysImport(name);
      // User canceled the OS file picker — close the dialog quietly
      if (r && r.canceled) {
        document.getElementById('keys-new-dialog').classList.add('hidden');
        return;
      }
    } else {
      r = await window.api.keysGenerate(name, comment || null);
    }
    if (!r.ok) {
      err.textContent = r.error || 'Unknown error.';
      err.classList.remove('hidden');
      return;
    }
    document.getElementById('keys-new-dialog').classList.add('hidden');
    await refreshKeysList();
    flashToast(`Key "${name}" ${_keysNewMode === 'import' ? 'imported' : 'generated'}.`);
  } finally {
    okBtn.disabled = false;
  }
}

// --- Deploy dialog -------------------------------------------------------
let _deployKeyName = '';
function openDeployDialog(name) {
  _deployKeyName = name;
  document.getElementById('keys-deploy-key').value = name;
  document.getElementById('keys-deploy-pass').value = '';
  const target = document.getElementById('keys-deploy-target');
  target.innerHTML = '';
  // Populate with every SSH session
  const sshSessions = savedSessions
    .filter(s => (s.type || 'ssh') === 'ssh')
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  if (!sshSessions.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = '(no SSH sessions saved)';
    target.appendChild(opt);
  } else {
    for (const s of sshSessions) {
      const opt = document.createElement('option');
      opt.value = s.id;
      const folder = s.folder ? `${s.folder} / ` : '';
      opt.textContent = `${folder}${s.name}  (${s.username || '?'}@${s.host}:${s.port || 22})`;
      target.appendChild(opt);
    }
  }
  const status = document.getElementById('keys-deploy-status');
  status.className = 'dialog-status hidden';
  status.textContent = '';
  document.getElementById('keys-deploy-dialog').classList.remove('hidden');
}

async function submitDeployDialog() {
  const target = document.getElementById('keys-deploy-target').value;
  if (!target) {
    const status = document.getElementById('keys-deploy-status');
    status.className = 'dialog-status err';
    status.textContent = 'Pick a target session first.';
    return;
  }
  const password = document.getElementById('keys-deploy-pass').value;
  const status = document.getElementById('keys-deploy-status');
  status.className = 'dialog-status';
  status.textContent = 'Connecting and deploying...';
  status.classList.remove('hidden');
  const okBtn = document.getElementById('keys-deploy-ok-btn');
  okBtn.disabled = true;
  try {
    const r = await window.api.keysDeploy(_deployKeyName, target, password || null);
    if (!r.ok) {
      status.className = 'dialog-status err';
      status.textContent = 'Failed: ' + r.error;
      return;
    }
    status.className = 'dialog-status ok';
    status.textContent = r.alreadyPresent
      ? 'Already present on the target — nothing to do.'
      : 'Deployed! Public key appended to ~/.ssh/authorized_keys.';
  } catch (e) {
    status.className = 'dialog-status err';
    status.textContent = 'Error: ' + e.message;
  } finally {
    okBtn.disabled = false;
  }
}

// --- Per-session key picker ---------------------------------------------
// Populates the dropdown in the New/Edit Session dialog so the user can
// pick a managed key without typing a path. "Browse external file..."
// opens the OS file picker and dumps the result into the keyPath input.
async function populateSessionKeyPicker(currentKeyPath) {
  const picker = document.getElementById('s-key-picker');
  const input = document.getElementById('s-key');
  if (!picker) return;
  // Clear everything except the fixed "None" and "External..." options
  picker.innerHTML =
    '<option value="">— None —</option>' +
    '<option value="__external__">Browse external file...</option>';
  let keys = _keysCache;
  // Refresh cache if empty — avoids showing an empty dropdown on first open
  if (!keys || !keys.length) {
    try { keys = await window.api.keysList(); _keysCache = keys || []; }
    catch { keys = []; }
  }
  if (keys && keys.length) {
    const sep = document.createElement('option');
    sep.disabled = true;
    sep.textContent = '── Managed keys ──';
    picker.appendChild(sep);
    for (const k of keys) {
      const opt = document.createElement('option');
      opt.value = k.privatePath;
      opt.textContent = `${k.name}  (${k.type})`;
      picker.appendChild(opt);
    }
  }
  // Initial selection: match currentKeyPath to one of the managed keys;
  // otherwise leave the free-form input as-is and select "None" in the
  // dropdown so the user can still see / edit the path they already had.
  picker.value = '';
  if (currentKeyPath) {
    for (const opt of picker.options) {
      if (opt.value === currentKeyPath) { picker.value = currentKeyPath; break; }
    }
  }
  input.value = currentKeyPath || '';
  refreshCustomSelect('s-key-picker');

  picker.onchange = async () => {
    const v = picker.value;
    if (v === '__external__') {
      // Keep the input as-is but open a file picker.
      // There's no keysPickExternal API — we reuse existing file-picker
      // ergonomics by just letting the user type/paste the path.
      // Future: wire up window.api to open a native file picker.
      alert('For external keys, paste the full path into the input below. Example:\n\nC:\\Users\\you\\.ssh\\id_rsa');
      picker.value = '';
      refreshCustomSelect('s-key-picker');
    } else if (v === '') {
      input.value = '';
    } else {
      input.value = v;
    }
  };
}

// --- Broadcast input (v0.19.27) -----------------------------------------
// Design: a single global Set<sessionId> of tabs in the broadcast group.
// When a tab's xterm onData handler fires, if its sessionId is in the group,
// the keystrokes are forwarded to EVERY member (including itself) via
// window.api.sshWrite. If the group has 0 or 1 member, broadcast is a no-op.
//
// Visual indicators (three, all pink, impossible to miss):
//   1. Member tabs get .broadcast class (pulsing pink border + 📡 prefix)
//   2. Status-bar pill "BROADCASTING TO N" (click to clear)
//   3. Warning banner at the top of the active terminal when the active
//      tab is itself a broadcast member
// Clearing the group is one click anywhere (pill, warning-bar Stop,
// context menu entry).

const broadcastGroup = new Set();

function toggleBroadcastMember(sessionId) {
  if (!sessionId) return;
  if (broadcastGroup.has(sessionId)) {
    broadcastGroup.delete(sessionId);
  } else {
    broadcastGroup.add(sessionId);
  }
  // If the set drops to 1 member, it's no longer a meaningful group —
  // keep the single membership so the user can add more later, but the
  // onData handler will no-op the broadcast path (see the size > 1 check).
  updateBroadcastUI();
}

function clearBroadcastGroup() {
  broadcastGroup.clear();
  updateBroadcastUI();
}

function updateBroadcastUI() {
  // 1. Tab styling — add/remove .broadcast on each tab's element
  for (const [_id, t] of tabs) {
    if (!t.tabEl) continue;
    if (broadcastGroup.has(t.sessionId)) t.tabEl.classList.add('broadcast');
    else t.tabEl.classList.remove('broadcast');
  }
  // 2. Status-bar pill
  const pill = document.getElementById('broadcast-indicator');
  const count = document.getElementById('bi-count');
  if (pill && count) {
    if (broadcastGroup.size >= 2) {
      count.textContent = String(broadcastGroup.size);
      pill.classList.remove('hidden');
    } else {
      pill.classList.add('hidden');
    }
  }
  // 3. Warning bar above the active terminal (only if the ACTIVE tab is
  //    itself a broadcasting member — otherwise the user is just viewing
  //    a non-broadcasting tab's output and doesn't need the warning there).
  updateBroadcastWarningBar();
}

function updateBroadcastWarningBar() {
  const t = tabs.get(activeTabId);
  // Remove any existing bar + marker class from every workspace (defensive)
  for (const [_id, tab] of tabs) {
    if (!tab.workspace) continue;
    const existing = tab.workspace.querySelector('.broadcast-warning-bar');
    if (existing) existing.remove();
    tab.workspace.classList.remove('has-broadcast-bar');
  }
  if (!t) return;
  if (!broadcastGroup.has(t.sessionId) || broadcastGroup.size < 2) return;
  const bar = document.createElement('div');
  bar.className = 'broadcast-warning-bar';
  const n = broadcastGroup.size;
  // v0.19.30: banner now has a QUICK-SEND command input + Send button in
  // addition to the label and Stop button. Type a command there, press
  // Enter (or click Send), and it goes to every broadcasting member as
  // "command\n" — same effect as typing it in a terminal, but without
  // needing to click into one. The input is auto-focused so you can
  // start typing immediately after broadcast turns on.
  bar.innerHTML = `
    <span class="bwb-icon">📡</span>
    <span class="bwb-label">Broadcast to <strong>${n}</strong>:</span>
    <input class="bwb-cmd" type="text" placeholder="type a command and press Enter — sends to all ${n} sessions" spellcheck="false" />
    <button class="bwb-send">Send</button>
    <button class="bwb-pw" title="Send a password to all broadcasting sessions (for sudo prompts)">🔒 Password</button>
    <button class="bwb-stop">Stop</button>
  `;
  const cmdInput = bar.querySelector('.bwb-cmd');
  const sendCmd = () => {
    const text = cmdInput.value;
    if (!text) return;
    // Send to every current broadcast member + newline so it executes
    for (const peerId of broadcastGroup) {
      try { window.api.sshWrite(peerId, text + '\r'); } catch {}
    }
    cmdInput.value = '';
    cmdInput.focus();
  };
  bar.querySelector('.bwb-send').onclick = sendCmd;
  cmdInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); sendCmd(); }
    else if (e.key === 'Escape') { e.preventDefault(); cmdInput.blur(); }
    // Stop the global shortcuts (Ctrl+T etc) from firing while typing a
    // command in this field — the user expects normal typing here.
    e.stopPropagation();
  });
  bar.querySelector('.bwb-pw').onclick = () => openBroadcastPasswordDialog();
  bar.querySelector('.bwb-stop').onclick = () => clearBroadcastGroup();

  // Clicks on label / icon / background shouldn't steal focus from the
  // terminal below (and the user shouldn't be able to text-select the
  // non-functional parts, which was confusing in v0.19.29).
  bar.querySelector('.bwb-icon').style.userSelect = 'none';
  bar.querySelector('.bwb-label').style.userSelect = 'none';

  // v0.19.29: the workspace is position:absolute inset:0 and the terminal
  // pane sits on top of it (also position:absolute inset:0). The banner is
  // position:absolute top:0 with z-index:5, and the .has-broadcast-bar
  // class on the workspace shifts the terminal pane's top:0 down to 36px
  // so the banner doesn't cover the first row of terminal output.
  t.workspace.appendChild(bar);
  t.workspace.classList.add('has-broadcast-bar');
  // The terminal got a bit smaller — refit so it still fills the space
  requestAnimationFrame(() => {
    try { t.fit.fit(); window.api.sshResize(t.sessionId, t.term.cols, t.term.rows); } catch {}
  });
}

function bindBroadcastUI() {
  const pill = document.getElementById('broadcast-indicator');
  if (pill) pill.onclick = () => clearBroadcastGroup();
}

// Tab close now cleans itself up inside closeTab() directly — no
// post-hoc wrapper needed.

// --- Command Palette (v0.19.28) ------------------------------------------
// VS Code-style quick launcher: Ctrl+Shift+P opens a fuzzy-searchable list
// of every open-able session plus every app action (settings, keys manager,
// toggle sidebar, etc.). Enter runs the top match. Arrow keys navigate.

let _paletteItems = [];
let _paletteFiltered = [];
let _paletteActiveIdx = 0;

function openPalette() {
  _paletteItems = collectPaletteItems();
  const overlay = document.getElementById('palette-overlay');
  const input = document.getElementById('palette-input');
  overlay.classList.remove('hidden');
  input.value = '';
  renderPaletteList('');
  // Focus after a tick so the overlay's display transition doesn't swallow it
  setTimeout(() => input.focus(), 10);
}
function closePalette() {
  document.getElementById('palette-overlay').classList.add('hidden');
}

// Build the item catalog fresh each open so it reflects the current state.
// Each item: { label, kind: 'session'|'action', icon, sub?, run: fn }
function collectPaletteItems() {
  const items = [];

  // --- Sessions (open/connect to them) ---
  for (const s of savedSessions) {
    const kind = s.type || 'ssh';
    const addr = s.host ? `${s.username || '?'}@${s.host}:${s.port || (kind === 'rdp' ? 3389 : 22)}` : '';
    items.push({
      label: `Open: ${s.name}`,
      sub: addr,
      kind: 'session',
      icon: kind === 'rdp' ? 'monitor' : 'server',
      run: () => openSession(s),
    });
  }

  // --- Actions ---
  const actions = [
    { label: 'New session…', icon: 'plus', run: () => openSessionDialog(null) },
    { label: 'Open Settings', icon: 'settings', run: () => document.getElementById('open-settings-btn')?.click() },
    { label: 'Open SSH Keys manager', icon: 'key', run: () => openKeysDialog() },
    { label: 'Collapse/expand sidebar', icon: 'sidebar', run: () => setSidebarCollapsed(!settings.sidebarCollapsed) },
    { label: 'Toggle file panel (Ctrl+B)', icon: 'folder', run: () => setFilePanelVisible(!settings.filePanelVisible) },
    { label: 'Reset display (restore layout defaults)', icon: 'refresh', run: () => resetLayoutToDefaults() },
    { label: 'Find in terminal (Ctrl+F)', icon: 'search', run: () => showSearchBar() },
    { label: 'Check for updates now', icon: 'download', run: async () => {
        document.getElementById('open-settings-btn')?.click();
        setTimeout(() => document.getElementById('updates-check-now')?.click(), 100);
      } },
    { label: 'Close current tab (Ctrl+W)', icon: 'x', run: () => { if (activeTabId) closeTab(activeTabId); } },
    { label: 'Duplicate current tab (Ctrl+D)', icon: 'copy', run: () => { if (activeTabId) duplicateTab(activeTabId); } },
    { label: 'Reconnect current tab', icon: 'rotate-cw', run: () => { if (activeTabId) reconnectTab(activeTabId); } },
  ];
  // Broadcast actions — contextual based on current state
  if (activeTabId) {
    const t = tabs.get(activeTabId);
    if (t) {
      if (broadcastGroup.has(t.sessionId)) {
        actions.push({ label: 'Remove current tab from broadcast (Ctrl+Shift+B)', icon: 'x', run: () => toggleBroadcastMember(t.sessionId) });
      } else {
        actions.push({ label: 'Add current tab to broadcast (Ctrl+Shift+B)', icon: 'radio', run: () => toggleBroadcastMember(t.sessionId) });
      }
    }
  }
  if (broadcastGroup.size > 0) {
    actions.push({ label: `Stop broadcasting (${broadcastGroup.size} session${broadcastGroup.size === 1 ? '' : 's'})`, icon: 'x', run: () => clearBroadcastGroup() });
  }
  for (const a of actions) items.push({ ...a, kind: 'action' });

  return items;
}

// Fuzzy match. Returns null if any query char isn't found in order;
// otherwise a score (higher = better) plus the matched char positions
// so we can bold them in the UI.
function fuzzyMatch(query, text) {
  if (!query) return { score: 0, matches: [] };
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  let ti = 0, qi = 0;
  let score = 0;
  let lastMatch = -2;
  const matches = [];
  while (qi < q.length && ti < t.length) {
    if (q[qi] === t[ti]) {
      matches.push(ti);
      let bonus = 1;
      if (ti === lastMatch + 1) bonus += 3; // consecutive chars
      if (ti === 0 || /[\s\-_\/.:]/.test(t[ti - 1])) bonus += 4; // word start
      score += bonus;
      lastMatch = ti;
      qi++;
    }
    ti++;
  }
  if (qi < q.length) return null;
  // Shorter matches rank higher (density bonus)
  score += 20 / (text.length + 1);
  return { score, matches };
}

function renderPaletteList(query) {
  const list = document.getElementById('palette-list');
  const q = (query || '').trim();
  let filtered;
  if (!q) {
    // No query: show actions first, then sessions; cap at 40 so scrolling isn't needed
    filtered = _paletteItems
      .map((it, i) => ({ it, idx: i, score: it.kind === 'action' ? 1 : 0.5, matches: [] }));
  } else {
    filtered = [];
    for (let i = 0; i < _paletteItems.length; i++) {
      const it = _paletteItems[i];
      const m = fuzzyMatch(q, it.label);
      if (m) filtered.push({ it, idx: i, score: m.score, matches: m.matches });
    }
    filtered.sort((a, b) => b.score - a.score);
  }
  _paletteFiltered = filtered.slice(0, 50);
  _paletteActiveIdx = 0;

  if (!_paletteFiltered.length) {
    list.innerHTML = `<div class="palette-empty">No matches for "${escapeHtml(q)}".</div>`;
    return;
  }

  list.innerHTML = '';
  for (let i = 0; i < _paletteFiltered.length; i++) {
    const { it, matches } = _paletteFiltered[i];
    const row = document.createElement('div');
    row.className = 'palette-item' + (i === 0 ? ' active' : '');
    row.dataset.idx = i;
    const labelHtml = highlightMatches(it.label, matches);
    const sub = it.sub ? `<span class="pi-sub">${escapeHtml(it.sub)}</span>` : '';
    row.innerHTML = `
      <span class="pi-icon">${window.icon ? window.icon(it.icon || 'chevron-right', 14) : ''}</span>
      <span class="pi-label">${labelHtml}</span>
      ${sub}
      <span class="pi-kind ${it.kind}">${it.kind}</span>
    `;
    row.onclick = () => runPaletteItem(i);
    row.onmouseenter = () => setPaletteActive(i);
    list.appendChild(row);
  }
}

function highlightMatches(text, matches) {
  if (!matches || !matches.length) return escapeHtml(text);
  let out = '';
  let last = 0;
  const set = new Set(matches);
  for (let i = 0; i < text.length; i++) {
    if (set.has(i)) {
      if (last < i) out += escapeHtml(text.slice(last, i));
      out += '<b>' + escapeHtml(text[i]) + '</b>';
      last = i + 1;
    }
  }
  if (last < text.length) out += escapeHtml(text.slice(last));
  return out;
}

function setPaletteActive(idx) {
  const list = document.getElementById('palette-list');
  if (!list) return;
  const rows = list.querySelectorAll('.palette-item');
  if (!rows.length) return;
  if (idx < 0) idx = 0;
  if (idx >= rows.length) idx = rows.length - 1;
  rows.forEach((r, i) => r.classList.toggle('active', i === idx));
  _paletteActiveIdx = idx;
  // Keep the active row in view
  const activeRow = rows[idx];
  if (activeRow) activeRow.scrollIntoView({ block: 'nearest' });
}

function runPaletteItem(idx) {
  const entry = _paletteFiltered[idx];
  if (!entry) return;
  closePalette();
  try { entry.it.run(); }
  catch (e) { console.error('[Palette] run failed:', e); }
}

function bindPalette() {
  const overlay = document.getElementById('palette-overlay');
  const input = document.getElementById('palette-input');
  if (!overlay || !input) return;
  // v0.19.36: Backdrop-click close removed for consistency with other dialogs.
  // The palette still closes via Esc (keyboard-initiated, intentional).
  input.addEventListener('input', () => renderPaletteList(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closePalette(); return; }
    if (e.key === 'Enter') { e.preventDefault(); runPaletteItem(_paletteActiveIdx); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setPaletteActive(_paletteActiveIdx + 1); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); setPaletteActive(_paletteActiveIdx - 1); return; }
    if (e.key === 'Home') { e.preventDefault(); setPaletteActive(0); return; }
    if (e.key === 'End') { e.preventDefault(); setPaletteActive(_paletteFiltered.length - 1); return; }
  });
}

// --- Broadcast password prompt (v0.19.31) -------------------------------
// Sends a password (plus \n) to every broadcasting session at once. Used
// to answer sudo prompts during fleet commands. The password is NEVER
// echoed to any terminal, logged, or written to disk — it goes straight
// from the masked input field to each session's SSH stream, then the
// field is cleared.
function openBroadcastPasswordDialog() {
  if (broadcastGroup.size < 2) return;
  const dlg = document.getElementById('bwb-pw-dialog');
  const input = document.getElementById('bwb-pw-input');
  const count = document.getElementById('bwb-pw-count');
  if (!dlg || !input) return;
  input.value = '';
  if (count) count.textContent = String(broadcastGroup.size);
  dlg.classList.remove('hidden');
  setTimeout(() => input.focus(), 20);
}

function bindBroadcastPasswordDialog() {
  const dlg = document.getElementById('bwb-pw-dialog');
  const input = document.getElementById('bwb-pw-input');
  const ok = document.getElementById('bwb-pw-ok');
  const cancel = document.getElementById('bwb-pw-cancel');
  if (!dlg || !input || !ok || !cancel) return;
  const close = () => {
    input.value = ''; // defensive — never leave a password in a DOM field
    dlg.classList.add('hidden');
  };
  const send = () => {
    // Capture + clear BEFORE sending so a slow SSH send can't leave the
    // password sitting in the DOM for an attacker with devtools open.
    const pw = input.value;
    input.value = '';
    if (!pw) { close(); return; }
    for (const peerId of broadcastGroup) {
      try { window.api.sshWrite(peerId, pw + '\r'); } catch {}
    }
    close();
  };
  ok.onclick = send;
  cancel.onclick = close;
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); send(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    e.stopPropagation(); // don't trigger global shortcuts while typing a password
  });
}

// --- Passwordless sudo setup wizard (v0.19.32) ---------------------------
// Opens a dialog from the SSH Keys manager that walks the user through
// setting up /etc/sudoers.d/<user> on a chosen server. The user picks a
// saved session, enters their current sudo password once, and ShellSync
// installs the sudoers rule and verifies it worked.

function bindNoPasswdWizard() {
  const openBtn = document.getElementById('keys-nopasswd-btn');
  if (openBtn) openBtn.onclick = () => openNoPasswdDialog();
  const cancel = document.getElementById('nopasswd-cancel-btn');
  if (cancel) cancel.onclick = () => document.getElementById('nopasswd-dialog').classList.add('hidden');
  const ok = document.getElementById('nopasswd-ok-btn');
  if (ok) ok.onclick = () => submitNoPasswdDialog();
}

function openNoPasswdDialog() {
  const dlg = document.getElementById('nopasswd-dialog');
  const target = document.getElementById('nopasswd-target');
  const pass = document.getElementById('nopasswd-pass');
  const status = document.getElementById('nopasswd-status');
  if (!dlg || !target) return;

  target.innerHTML = '';
  const sshSessions = savedSessions
    .filter(s => (s.type || 'ssh') === 'ssh')
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  if (!sshSessions.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = '(no SSH sessions saved)';
    target.appendChild(opt);
  } else {
    for (const s of sshSessions) {
      const opt = document.createElement('option');
      opt.value = s.id;
      const folder = s.folder ? `${s.folder} / ` : '';
      opt.textContent = `${folder}${s.name}  (${s.username || '?'}@${s.host}:${s.port || 22})`;
      target.appendChild(opt);
    }
  }
  pass.value = '';
  status.className = 'dialog-status hidden';
  status.textContent = '';
  dlg.classList.remove('hidden');
  setTimeout(() => pass.focus(), 30);
}

async function submitNoPasswdDialog() {
  const target = document.getElementById('nopasswd-target').value;
  const passEl = document.getElementById('nopasswd-pass');
  const status = document.getElementById('nopasswd-status');
  const ok = document.getElementById('nopasswd-ok-btn');
  if (!target) {
    status.className = 'dialog-status err';
    status.textContent = 'Pick a target session first.';
    status.classList.remove('hidden');
    return;
  }
  const password = passEl.value;
  // Clear the password field BEFORE sending so it's not left in the DOM.
  passEl.value = '';
  if (!password) {
    status.className = 'dialog-status err';
    status.textContent = 'Enter your current sudo password for that server.';
    status.classList.remove('hidden');
    return;
  }
  status.className = 'dialog-status';
  status.textContent = 'Connecting and installing sudoers rule...';
  status.classList.remove('hidden');
  ok.disabled = true;
  try {
    const r = await window.api.sudoSetupPasswordless(target, password);
    if (!r.ok) {
      status.className = 'dialog-status err';
      status.textContent = 'Failed: ' + r.error;
      return;
    }
    status.className = 'dialog-status ok';
    status.textContent = r.alreadyConfigured
      ? 'Already configured — this server already lets you sudo without a password.'
      : `Done. ${r.sudoersPath || 'Sudoers file'} installed and verified. You can now run sudo on this server without a password.`;
  } catch (e) {
    status.className = 'dialog-status err';
    status.textContent = 'Error: ' + e.message;
  } finally {
    ok.disabled = false;
  }
}

// --- Sudo prompt auto-fill (v0.19.34) ------------------------------------
// Watches each SSH session's incoming data stream for sudo password prompts
// and, when matched, sends the session's saved sudo password automatically.
// Only enabled on a session when the user has explicitly turned on the
// "Auto-fill sudo password" checkbox AND has a saved sudo password.
//
// SAFETY MODEL — because auto-sending credentials based on terminal output
// is inherently risky, several layers:
//   1. Opt-in per session. Default off. Never auto-fills otherwise.
//   2. Strict regex: only the canonical sudo prompt strings. Not a loose
//      match for the word "password" — only the sudo-generated prompts.
//   3. Must match at the END of the buffer (meaning the prompt is what's
//      waiting for input right now), not somewhere mid-stream.
//   4. Rate limit: if we sent the sudo password within the last 3 seconds,
//      we don't send again. Prevents send storms when a sudo attempt
//      fails and the server re-prompts quickly — sending the same wrong
//      password repeatedly would lock the user out.
//   5. Password is fetched fresh from main each time (not cached in the
//      renderer), and cleared from the local variable right after send.
//   6. Visible feedback: a toast appears each time ShellSync auto-fills,
//      so the user can see when it's happening.

// Known sudo password prompt patterns. Keep this TIGHT — adding looser
// patterns raises the false-positive risk. These are the strings sudo
// itself produces (in English and default config).
const SUDO_PROMPT_PATTERNS = [
  /\[sudo\] password for [A-Za-z_][A-Za-z0-9._-]*:\s*$/,
  /\[sudo: authenticate\] Password:\s*$/i,
  /\[sudo\] Password:\s*$/i,
];

// Per-session buffer for the last ~400 bytes of output. We check against
// this rolling window so a prompt split across two data chunks still matches.
const _sudoScanBuffer = new WeakMap();
// Per-session timestamp of the last auto-fill, for rate limiting.
const _sudoLastFillAt = new WeakMap();
const SUDO_FILL_MIN_INTERVAL_MS = 3000;

function observeSudoPrompt(entry, dataStr) {
  if (!entry || !entry.session) return;
  const session = savedSessions.find(s => s.id === entry.session.id) || entry.session;
  if (!session.sudoAutoFill) return;
  if (!session.hasSudoPassword) return;

  // Maintain a short rolling buffer of the most recent output.
  let buf = _sudoScanBuffer.get(entry) || '';
  buf += dataStr;
  // Trim to the trailing 500 chars — enough to catch any sudo prompt line.
  if (buf.length > 500) buf = buf.slice(-500);
  _sudoScanBuffer.set(entry, buf);

  // Strip ANSI escape sequences so colored prompts still match. This
  // handles CSI (ESC [ ...) and the small set of other codes sudo and
  // shells typically emit. Non-exhaustive — good enough for prompt
  // detection, not a general ANSI parser.
  const cleaned = buf.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\x1b\].*?(\x07|\x1b\\)/g, '');

  // Only treat it as a match if the cleaned buffer ENDS with a prompt.
  // That tells us the server is waiting for input right now, not that
  // the word appeared mid-output.
  const matched = SUDO_PROMPT_PATTERNS.some(re => re.test(cleaned));
  if (!matched) return;

  // Rate limit — if we auto-filled within the last N ms, don't do it
  // again. Prevents sending a wrong password in a loop.
  const now = Date.now();
  const last = _sudoLastFillAt.get(entry) || 0;
  if (now - last < SUDO_FILL_MIN_INTERVAL_MS) return;
  _sudoLastFillAt.set(entry, now);
  // Clear the buffer so the SAME prompt text (which stays on screen)
  // doesn't retrigger after another unrelated byte arrives.
  _sudoScanBuffer.set(entry, '');

  // Fetch, send, clear.
  (async () => {
    try {
      const r = await window.api.getSessionSudoPassword(session.id);
      if (!r || !r.ok || !r.password) return;
      const pw = r.password;
      try { window.api.sshWrite(entry.sessionId, pw + '\r'); } catch {}
      // Visible feedback so the user knows ShellSync just fired a password.
      // Reuses the existing flashToast helper if present; falls back to a
      // one-off inline toast otherwise.
      const msg = `🔒 Auto-filled sudo password for ${session.name}.`;
      if (typeof flashToast === 'function') flashToast(msg);
      else console.log('[ShellSync]', msg);
    } catch (e) {
      console.warn('[ShellSync] Sudo auto-fill failed:', e);
    }
  })();
}

// --- Two-factor authentication UI (v0.20.0) ------------------------------
// Three-step setup dialog:
//   Step choice  → pick "generate new" or "import existing"
//   Step import  → (existing only) paste the secret
//   Step verify  → scan QR / enter code / confirm password → commit
// Separate disable dialog (password + current code).

let _tfaSetupMode = 'new';   // 'new' or 'existing'
let _tfaSetupSecret = '';
let _tfaSetupOtpauth = '';

function showTfaStep(step) {
  for (const s of ['choice', 'import', 'verify']) {
    const el = document.getElementById('tfa-step-' + s);
    if (el) el.classList.toggle('hidden', s !== step);
  }
}

function openTfaSetupDialog() {
  _tfaSetupMode = 'new';
  _tfaSetupSecret = '';
  _tfaSetupOtpauth = '';
  document.getElementById('tfa-existing-secret').value = '';
  document.getElementById('tfa-verify-password').value = '';
  document.getElementById('tfa-verify-code').value = '';
  document.getElementById('tfa-import-error').classList.add('hidden');
  document.getElementById('tfa-verify-error').classList.add('hidden');
  showTfaStep('choice');
  document.getElementById('tfa-setup-dialog').classList.remove('hidden');
}
function closeTfaSetupDialog() {
  document.getElementById('tfa-setup-dialog').classList.add('hidden');
  _tfaSetupSecret = '';
  _tfaSetupOtpauth = '';
}

async function tfaStartNewFlow() {
  _tfaSetupMode = 'new';
  const r = await window.api.twoFactorPrepareNew(navigator.userAgent.includes('Mac') ? 'this-mac' : 'this-pc');
  if (!r || !r.ok) {
    alert('Could not prepare 2FA setup: ' + ((r && r.error) || 'unknown error'));
    return;
  }
  _tfaSetupSecret = r.secret;
  _tfaSetupOtpauth = r.otpauthUrl;
  document.getElementById('tfa-qr-container').innerHTML = r.qrSvg;
  document.getElementById('tfa-secret-text').textContent = r.secret;
  showTfaStep('verify');
  setTimeout(() => document.getElementById('tfa-verify-password').focus(), 50);
}

function tfaStartImportFlow() {
  _tfaSetupMode = 'existing';
  showTfaStep('import');
  setTimeout(() => document.getElementById('tfa-existing-secret').focus(), 50);
}

async function tfaSubmitImport() {
  const secretRaw = document.getElementById('tfa-existing-secret').value;
  const errEl = document.getElementById('tfa-import-error');
  errEl.classList.add('hidden');
  const r = await window.api.twoFactorPrepareExisting(secretRaw, 'this-device');
  if (!r || !r.ok) {
    errEl.textContent = (r && r.error) || 'Could not parse the secret.';
    errEl.classList.remove('hidden');
    return;
  }
  _tfaSetupSecret = r.secret;
  _tfaSetupOtpauth = r.otpauthUrl;
  document.getElementById('tfa-qr-container').innerHTML = r.qrSvg;
  document.getElementById('tfa-secret-text').textContent = r.secret;
  showTfaStep('verify');
  setTimeout(() => document.getElementById('tfa-verify-password').focus(), 50);
}

async function tfaSubmitVerify() {
  const pw = document.getElementById('tfa-verify-password').value;
  const code = document.getElementById('tfa-verify-code').value.trim();
  const errEl = document.getElementById('tfa-verify-error');
  errEl.classList.add('hidden');
  if (!pw) { errEl.textContent = 'Enter your App Login password.'; errEl.classList.remove('hidden'); return; }
  if (!/^\d{6}$/.test(code)) { errEl.textContent = 'Enter the 6-digit code from your authenticator.'; errEl.classList.remove('hidden'); return; }

  const r = await window.api.twoFactorEnable(pw, _tfaSetupSecret, code);
  if (!r || !r.ok) {
    errEl.textContent = (r && r.error) || 'Could not enable 2FA.';
    errEl.classList.remove('hidden');
    return;
  }
  // Clear sensitive fields before closing
  document.getElementById('tfa-verify-password').value = '';
  document.getElementById('tfa-verify-code').value = '';
  closeTfaSetupDialog();
  flashToast('Two-factor authentication enabled.');
  // Refresh the button visibility in Settings so Enable→Disable swap sticks
  refreshTfaButtons();
}

function openTfaDisableDialog() {
  document.getElementById('tfa-disable-password').value = '';
  document.getElementById('tfa-disable-code').value = '';
  document.getElementById('tfa-disable-error').classList.add('hidden');
  document.getElementById('tfa-disable-dialog').classList.remove('hidden');
  setTimeout(() => document.getElementById('tfa-disable-password').focus(), 50);
}
function closeTfaDisableDialog() {
  document.getElementById('tfa-disable-dialog').classList.add('hidden');
}

async function tfaSubmitDisable() {
  const pw = document.getElementById('tfa-disable-password').value;
  const code = document.getElementById('tfa-disable-code').value.trim();
  const errEl = document.getElementById('tfa-disable-error');
  errEl.classList.add('hidden');
  if (!pw || !/^\d{6}$/.test(code)) {
    errEl.textContent = 'Need both the App Login password and a current 6-digit code.';
    errEl.classList.remove('hidden');
    return;
  }
  const r = await window.api.twoFactorDisable(pw, code);
  if (!r || !r.ok) {
    errEl.textContent = (r && r.error) || 'Could not disable 2FA.';
    errEl.classList.remove('hidden');
    return;
  }
  document.getElementById('tfa-disable-password').value = '';
  document.getElementById('tfa-disable-code').value = '';
  closeTfaDisableDialog();
  flashToast('Two-factor authentication disabled.');
  refreshTfaButtons();
}

async function refreshTfaButtons() {
  const enableBtn = document.getElementById('tfa-enable-btn');
  const disableBtn = document.getElementById('tfa-disable-btn');
  const desc = document.getElementById('tfa-desc');
  if (!enableBtn || !disableBtn) return;
  try {
    const st = await window.api.twoFactorStatus();
    const enabled = !!(st && st.enabled);
    enableBtn.classList.toggle('hidden', enabled);
    disableBtn.classList.toggle('hidden', !enabled);
    if (desc) {
      desc.textContent = enabled
        ? '2FA is on. Logins also require a 6-digit code from your authenticator.'
        : 'Add a 6-digit code from your authenticator app on top of the App Login password.';
    }
  } catch { /* best-effort */ }
}

function bindTfaUi() {
  const enableBtn = document.getElementById('tfa-enable-btn');
  const disableBtn = document.getElementById('tfa-disable-btn');
  if (enableBtn) enableBtn.onclick = () => openTfaSetupDialog();
  if (disableBtn) disableBtn.onclick = () => openTfaDisableDialog();

  // Setup-dialog buttons
  const modeNew = document.getElementById('tfa-mode-new');
  const modeExisting = document.getElementById('tfa-mode-existing');
  if (modeNew) modeNew.onclick = () => tfaStartNewFlow();
  if (modeExisting) modeExisting.onclick = () => tfaStartImportFlow();

  const importBack = document.getElementById('tfa-import-back');
  const importNext = document.getElementById('tfa-import-next');
  if (importBack) importBack.onclick = () => showTfaStep('choice');
  if (importNext) importNext.onclick = () => tfaSubmitImport();

  const verifyBack = document.getElementById('tfa-verify-back');
  const verifyCancel = document.getElementById('tfa-verify-cancel');
  const verifyOk = document.getElementById('tfa-verify-ok');
  if (verifyBack) verifyBack.onclick = () => showTfaStep(_tfaSetupMode === 'existing' ? 'import' : 'choice');
  if (verifyCancel) verifyCancel.onclick = () => closeTfaSetupDialog();
  if (verifyOk) verifyOk.onclick = () => tfaSubmitVerify();

  const secretCopy = document.getElementById('tfa-secret-copy');
  if (secretCopy) secretCopy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(_tfaSetupSecret || '');
      flashToast('Secret copied to clipboard. Delete the copy after use.');
    } catch (e) { alert('Clipboard copy failed: ' + e.message); }
  };

  // Disable-dialog buttons
  const disCancel = document.getElementById('tfa-disable-cancel');
  const disOk = document.getElementById('tfa-disable-ok');
  if (disCancel) disCancel.onclick = () => closeTfaDisableDialog();
  if (disOk) disOk.onclick = () => tfaSubmitDisable();

  // Enter-to-submit in the import/verify/disable inputs
  const existingInput = document.getElementById('tfa-existing-secret');
  if (existingInput) existingInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); tfaSubmitImport(); }
  });
  for (const id of ['tfa-verify-password', 'tfa-verify-code']) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); tfaSubmitVerify(); }
    });
  }
  for (const id of ['tfa-disable-password', 'tfa-disable-code']) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); tfaSubmitDisable(); }
    });
  }

  // Initial state — update on each Settings open
  refreshTfaButtons();
}
