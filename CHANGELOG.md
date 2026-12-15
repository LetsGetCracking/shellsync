# Changelog

All notable changes to ShellSync are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Security-relevant changes are marked with **[SECURITY]**.

## [0.20.3] — 2026-12

### Fixed

- **Clicking "Enable 2FA..." or "Disable 2FA..." in Settings did nothing visible.** The two 2FA dialogs were opening correctly, but the Settings dialog (which is already open when you click the button) covered them because every dialog uses `z-index: 200` and Settings came after the TFA dialogs in DOM order. Bumped the TFA dialogs to `z-index: 210` so they stack cleanly on top of Settings.

## [0.20.2] — 2026-12

### Fixed

- **2FA code field on the login screen was showing even for users who hadn't enabled 2FA.** The field has `class="hidden"` by default, but the ShellSync stylesheet uses element-specific hidden rules (no global `.hidden { display: none }`) and I forgot to add one for `#login-code`. Fixed — field only appears when the renderer confirms `twoFactorEnabled: true` against main on login-screen show.

## [0.20.1] — 2026-12

### Fixed

- **2FA code field on the login screen now matches the password field.** v0.20.0's styling override only targeted inputs with `type="password"`, so the `type="text"` code field got none of the lock-screen input styling — it rendered with a different look and a letter-spacing so wide the placeholder got truncated to "6-digit 2FA cod". Widened the selector to cover both input types, so password and code share the same dark card, border, cyan focus glow, and sizing.

## [0.20.0] — 2026-12

### Added — Two-factor authentication for App Login

Optional second-factor layer on top of the App Login password. Verified against the full RFC 6238 test-vector suite (SHA1 TOTP, 30-second window, 6-digit codes).

**Features**
- **Google Authenticator, Authy, 1Password, Bitwarden, Microsoft Authenticator** — any TOTP-compliant app works. Standard `otpauth://` URL, standard 30-second window, 6-digit codes.
- **"Generate new 2FA secret"** path for the first computer — ShellSync creates a secret and shows you the QR code + the plaintext secret (write it down if you want to set up more computers later).
- **"I already have a 2FA key"** path for a second / replacement computer — paste the secret from the first computer, and the same authenticator entry will produce valid codes for both installs. One entry in your authenticator app, works everywhere.
- **Setup requires proof** — you can't enable 2FA until you've typed a valid current code from your authenticator. Prevents accidentally locking yourself out with a secret you can't produce codes for.
- **Login screen** — a 6-digit code input appears below the password field only when 2FA is enabled on this install. Hidden otherwise, so people who haven't opted in don't see anything new.
- **Disable requires both password AND current code** — so someone who finds your App Login password alone can't turn 2FA off.
- **Clock-drift tolerance** of ±30 seconds, matching Google Authenticator's behavior.

**Security**
- **[SECURITY]** The TOTP secret is DPAPI-encrypted alongside the App Login password hash in `settings.json`. Same security envelope as every other ShellSync credential — tied to the Windows/macOS user account, not portable to another user on the same machine.
- **[SECURITY]** Rate limiting (same as the existing App Login password backoff) applies to 2FA code failures too.
- **[SECURITY]** If 2FA is enabled on a `settings.json` that's then copied to another machine where DPAPI can't decrypt the secret, login fails closed with an explicit error message — not silently allowed through.
- **[SECURITY]** The secret is shown to the user **only** during initial setup. It can't be recovered from Settings later. To view it again, you disable and re-enable (which requires both password and a current code, so it's not a backdoor).

**When to use it**
- You share a computer with other users and want a second layer on top of App Login
- You use ShellSync on multiple computers and want a single authenticator entry across all of them (import path on the 2nd+ machine)
- You want defense in depth against someone casually finding your password

## [0.19.40] — 2026-12

### Fixed

- **Per-session Auto-fill sudo checkbox, saved sudo password, and jump host assignment all reset on every restart.** The `migrateSession` function in the renderer rebuilds each loaded session from a hardcoded whitelist of fields, and that whitelist was never updated when the sudo-password (v0.19.34) and jump-host (v0.19.25) fields were added. Each time you relaunched ShellSync, those fields fell off the session on the way in, even though main.js had happily written them to `sessions.json`. Whitelist now includes `jumpSessionId`, `hasSudoPassword`, and `sudoAutoFill`, so all three persist properly across restarts.

  **Impact for existing installs:** on first launch of v0.19.40, sessions saved under any previous version will still be missing these fields — because they were already stripped the last time the app ran. You'll need to open each session's Edit dialog once, re-tick Auto-fill, re-enter the sudo password, and re-pick the jump host. After that, they stick forever.

## [0.19.39] — 2026-12

### Added

- **Close button on the App Login screen.** Top-right corner X, red on hover, same behavior as the title-bar close. Previously the login screen hid the title bar entirely, so if you didn't remember your App Login password (or just wanted to quit) the only way to close ShellSync was right-clicking the taskbar icon. Now you can quit from the login card itself.

## [0.19.38] — 2026-12

### Fixed

- **"Move to Folder" dropdown wouldn't close after picking a folder** and blocked the Move button underneath. Root cause: the custom-select dropdown lives inside a `<label>` wrapping the hidden native `<select>`, and label-click forwarding was triggering a synthetic click on the native select that interfered with the close path. The row-click handler now calls `stopPropagation()` and `preventDefault()` on both the click and the mousedown so the click stays strictly local to the row.
- **Escape key now closes any open custom-select dropdown.** Safety net if anything else keeps a dropdown from closing.
- Same fix applies to every custom-select in the app: font family, font weight, Folder picker in the Session dialog, SSH Key picker, Jump host picker, Move-to-Folder picker.

## [0.19.37] — 2026-12

### Changed

- **macOS icon updated to match the new Windows icon** (terminal window with `>_` prompt + gold SSH/SFTP transfer badge). The Mac build's `build/icon.icns` was still the old cyan hexagon left over from v0.19.14 — v0.19.35's icon refresh only swapped the Windows `.ico`. Now generated from the same 1024×1024 PNG source so both platforms match. Nothing else changes in the Mac build pipeline: the adhoc codesign postbuild from v0.19.14 still runs to keep XProtect happy.

## [0.19.36] — 2026-12

### Fixed

- **Dialogs no longer close when you click or scroll outside the card.** The previous "click the dimmed backdrop to close" behavior was catching `mouseup` events from text-selection drags — if you clicked inside a textarea, dragged to select text, and released the mouse outside the card, the dialog would close and lose your work. Scroll gestures that grazed the backdrop could trigger the same thing. Every dialog (Session, Settings, Saved commands, Edit command, Command palette) now closes **only via its explicit Cancel / Close / Save button**. Esc still works where it did before (Command palette); nothing else changes.

## [0.19.35] — 2026-12

### Changed

- **New application icon.** Terminal window with a `>_` prompt and a gold SSH/SFTP transfer badge (up/down arrows). Replaces the previous cyan hexagon mark across the Windows installer (`build/icon.ico`), the taskbar, the sidebar brand block, the title bar, and the App Login screen — one icon, everywhere, so the installed binary matches what you see inside the app.

## [0.19.34] — 2026-12

### Added — Per-session sudo password + auto-fill (Part B)

The fallback for servers where you can't change sudoers (locked-down corporate boxes, etc.) — ShellSync can now store an encrypted sudo password per session and auto-answer sudo prompts in the terminal.

- **New "Sudo password" field** in the New/Edit Session dialog, stored DPAPI-encrypted like the regular SSH password. Separate Clear-saved button.
- **"Auto-fill sudo password when ShellSync sees a sudo prompt" checkbox.** Opt-in per session. Default off. When on, ShellSync watches the session's terminal output for the canonical sudo prompts and sends the saved password + Enter.
- **Visible feedback** — a toast appears each time ShellSync auto-fills ("🔒 Auto-filled sudo password for &lt;session&gt;") so you always know when it's happening.

### Safety design — this is credential auto-send, so the layers matter

- **[SECURITY]** Opt-in per session. Never auto-fills unless both the checkbox is on AND a sudo password is saved for that session.
- **[SECURITY]** Strict prompt matching — only the canonical strings sudo produces: `[sudo] password for <user>:`, `[sudo: authenticate] Password:`, `[sudo] Password:`. Not a loose match on the word "password". A malicious server command that happens to print the word doesn't trigger a send.
- **[SECURITY]** Must match at the *end* of the recent output buffer — meaning the prompt is what's waiting for input right now — not somewhere mid-stream.
- **[SECURITY]** Rate limited: at most one auto-fill every 3 seconds per session. Prevents a wrong password being re-sent in a loop (which would lock the user out of sudo).
- **[SECURITY]** Password is fetched fresh from the main process each time, never cached in the renderer. Cleared from the local variable immediately after send.
- **[SECURITY]** ANSI escape sequences are stripped from the scan buffer so colored prompts match, but the stripper is prompt-matching-only; it doesn't try to be a general ANSI parser.

### When to use Part B vs the Part A wizard

- **Prefer Part A** (passwordless sudo wizard, v0.19.33) when you own the server or an admin will let you add a sudoers drop-in. Zero password storage, zero auto-send logic, zero risk.
- **Use Part B** (this release) only when you can't change sudoers on the server — restricted hosts, shared boxes, corporate environments where sudoers is managed centrally.

## [0.19.33] — 2026-11

### Fixed

- **Passwordless sudo wizard always reported "Already configured" without actually doing anything.** The verification script in v0.19.32 ran inside `sudo -S bash` (i.e. as root), and then checked `sudo -n true` — which **always** succeeds when you're root, regardless of what the actual target user's sudoers rules say. The wizard concluded the user was already passwordless and bailed before writing any sudoers file.

  Fix: both the pre-check and the post-install verification now drop out of root with `su - "$USER_TO_CHECK" -s /bin/sh -c "sudo -n true"`, so the test actually reflects what the target user can do — not what root can do. Additionally sets `chown root:root` on the written sudoers file to match what `visudo` would produce.

  If you ran the wizard on v0.19.32 and nothing actually got installed, that's why. Re-run on v0.19.33 and it should work.

## [0.19.32] — 2026-11

### Added — Passwordless sudo setup wizard

The natural companion to the SSH Key Manager's Deploy feature: one-time setup that stops a server from asking for a sudo password ever again.

- **New button in the SSH Keys manager toolbar: "Set up passwordless sudo..."**
- Pick a target session, type your current sudo password **once**, click **Set up**
- ShellSync connects, writes `/etc/sudoers.d/<username>` with the one-line rule `<username> ALL=(ALL) NOPASSWD:ALL`, chmods it `0440`, and verifies with `sudo -n true` that passwordless sudo now works
- If verification fails (e.g. `/etc/sudoers` doesn't `#includedir /etc/sudoers.d`), the drop-in file is rolled back automatically
- Idempotent: if passwordless sudo is already configured for your user, the wizard reports that and does nothing

### Security

- **[SECURITY]** The sudo password is sent via `sudo -S` stdin, not on the command line — it never appears in `/proc/<pid>/cmdline` or process lists.
- **[SECURITY]** The username used in the sudoers rule is read from the saved session (not from user-typed input) and strictly validated against POSIX username rules before being embedded in the shell script. An attacker-controlled session record with a crafted username can't inject shell metacharacters.
- **[SECURITY]** Same TOFU host-key verification as every other SSH connection — a MITM can't trick the wizard into deploying the sudoers rule to the wrong host.
- Host verification, auth-failure detection, and "user not in sudoers" detection all surface distinct error messages so you know exactly what went wrong.

### Workflow (recommended)

1. Settings → SSH Keys → **Generate ed25519**
2. Click the deploy arrow on the key → pick the server → enter current password → **Deploy**
3. Click **Set up passwordless sudo...** → pick the same server → enter current password → **Set up**
4. Edit the session → set the Private key dropdown to your new key → clear the password → Save
5. That server is now passwordless end-to-end (SSH key for login, NOPASSWD for sudo). Works in broadcast mode without any password prompts.

## [0.19.31] — 2026-11

### Added — Broadcast "Send password" button

The pain point: when you run `sudo <anything>` in broadcast mode, every server prompts for a password. Typing the password in the command field would send it as cleartext to every session at once — bad if the servers echo it to a log, or if the session is being watched.

- **New amber 🔒 Password button in the broadcast banner.** Opens a masked modal, type the password once, hit Enter — the password (plus Enter) is sent to every broadcasting session at that moment.
- **Password never touches a terminal visibly** — it goes straight from the masked field to each SSH stream, then the field is cleared from memory.
- **[SECURITY]** The field is emptied *before* the SSH writes fire so a slow send can't leave the password lingering in the DOM.
- The button is intentionally styled amber (not pink like the regular Send) so it reads as a sensitive-action button, not an ordinary one.

### Not included in this version

- **Per-server sudo passwords.** Right now the Send-password button assumes the same password works on every broadcasting server (the common case for a fleet). If servers have different sudo passwords, use the button once per sub-group: add only the matching servers to the broadcast, send the password, then regroup. A future release can detect sudo prompts per-session and hand the right password to each — not yet.

## [0.19.30] — 2026-11

### Added

- **Quick-send command input in the broadcast banner.** The banner now has an inline text input: type a command, press Enter (or click Send), and it fires on every broadcasting server at once — no need to click into a terminal first. Useful for one-off fleet commands like `sudo apt update` without taking focus away from whatever you're currently looking at.
- The input auto-clears after send and stays focused so you can chain several commands in a row.

### Fixed

- **Clicking in the banner (outside the Stop button) used to steal focus from the terminal and let you text-select the warning label**, which looked like you could type there when you actually couldn't. The non-functional parts of the banner (icon, label) are now marked non-selectable; the input field is the only typing surface in the banner.

## [0.19.29] — 2026-11

### Fixed

- **Broadcast warning banner was hidden behind the terminal.** The `.workspace` and `.pane-term` are both `position: absolute; inset: 0`, which meant the banner I inserted as a child of the workspace got overlapped by the terminal pane — only a thin sliver was visible above the tab area. The banner is now explicitly positioned at `top: 0` with `z-index: 5`, and when it's present a `.has-broadcast-bar` class shifts the terminal pane's top down 36px so the banner sits cleanly above the first row of terminal output.

## [0.19.28] — 2026-11

### Added — Command palette

VS Code-style quick launcher. Press `Ctrl+Shift+P` from anywhere in the app.

- **Fuzzy search over everything you can do.** Type a few letters — matching sessions and actions appear ranked by match quality. Word-start matches rank highest (`ngx` matches `nginx-gateway` before `plug-in-gateway`).
- **Catalog includes:**
  - Every saved session (opens / connects to it)
  - Settings, SSH Keys manager, New session, New folder
  - Toggle sidebar, Toggle file panel, Reset display
  - Find in terminal, Close/Duplicate/Reconnect current tab
  - Add/remove current tab from broadcast, Stop broadcasting
  - Check for updates now
- **Keyboard navigation**: `↑` `↓` to move, `Enter` to run the highlighted entry, `Esc` to close. Mouse works too.
- **Matched letters are highlighted in cyan** in each result row so you can see why it matched.
- **Contextual actions** — the "Add to broadcast" entry only appears when you have an active tab and the tab isn't already in the group. "Stop broadcasting" only appears when a group is active.

## [0.19.27] — 2026-11

### Added — Broadcast input

Type once, send to many — the big productivity multiplier when managing a fleet.

- **Add any set of open tabs to a single broadcast group.** When two or more tabs are grouped, keystrokes typed in any member are mirrored to every member's SSH stream. Run `apt update` once, hit ten servers.
- **How to tag a tab:** right-click the tab → *Add to broadcast* (or *Remove from broadcast*), **or** press `Ctrl+Shift+B` while the tab is active.
- **How to stop:** click the pink pill in the status bar, click Stop in the warning bar, or use the right-click *Stop broadcasting (all)* entry.
- **Three overlapping visual warnings** so you never accidentally `rm -rf` three servers:
  1. Member tabs show a **pulsing pink border** + 📡 prefix in the tab bar
  2. **Status bar pill** — bright pink `📡 BROADCASTING TO N × STOP` — clickable to clear the group
  3. **Warning banner** above the active terminal when the active tab is itself a broadcast member: "Typing here goes to N sessions — [Stop]"
- Closing a tab automatically removes it from the group.

### Not included in this version

- **Multiple named broadcast groups** (Group A, Group B). One group is enough for the common fleet-admin workflow; multi-group support is a straightforward extension if the need comes up.
- **Dangerous-command warnings** (prompt before broadcasting `rm`, `shutdown`, `reboot`). The three persistent visual indicators are the v1 safety mechanism — a per-command confirm would be noisy enough that users would learn to dismiss it reflexively.

## [0.19.26] — 2026-11

### Added — SSH Key Manager

A first-class SSH key manager, accessible from Settings → SSH Keys → Open SSH Keys manager.

- **Generate ed25519 keypair** with one click. Private key written as PKCS8 PEM (chmod 0600), public key written in OpenSSH `ssh-ed25519 <base64> <comment>` format next to it.
- **Import existing key** from a file picker (PEM, `.ppk`, OpenSSH). Parses via `ssh2.utils.parseKey` so if it imports, it connects. Passphrase-protected keys not supported yet — decrypt them first with `ssh-keygen -p -f`.
- **Copy public key** to the clipboard (one click, ready to paste into `authorized_keys`).
- **Delete key** with confirmation.
- **Deploy to server** (the `ssh-copy-id` equivalent): pick a saved SSH session, enter its password (or use its stored credentials), and ShellSync connects, appends the public key to `~/.ssh/authorized_keys` on the target, and disconnects. Idempotent — safe to re-run; already-present keys aren't duplicated. Creates `~/.ssh` with `0700` and `authorized_keys` with `0600` if they don't exist.
- Keys live in `%APPDATA%\ShellSync\keys\` on Windows, isolated from your personal `~/.ssh/`. The private key never leaves the main process in any IPC response — only metadata (name, type, fingerprint) and the public key reach the renderer.

### Added — Per-session key picker

- The "Private key" field in the New/Edit Session dialog is now a **dropdown picker** listing your managed keys plus an **External file** option for keys on disk outside ShellSync. Picking a managed key fills in its absolute path — no change to how sessions store the key (still `keyPath`), so existing SSH connections keep working unchanged.

### Security

- **[SECURITY]** Key deployment runs under the same TOFU host-key verification as normal connections. If the target's host key is unknown or has changed, the user is prompted exactly as for a regular SSH connect — a MITM can't trick the deployer into sending a password or deployed pubkey to the wrong host.
- Deploy escapes the public-key line for safe inclusion in the remote shell command (`\\`, `"`, `$`, `` ` ``). An attacker-controlled public-key comment can't break out of the quoted string.

## [0.19.25] — 2026-11

### Added

- **Jump host / ProxyJump support.** You can now connect to servers that live behind a bastion / jump host — the equivalent of `ssh -J bastion target`. In the New/Edit Session dialog there's a new **Connect through (jump host)** dropdown that lists your other saved SSH sessions. Pick one, and ShellSync will first connect to the jump host, then tunnel the target connection through it via `forwardOut`. Each hop verifies its own host key independently (TOFU on both). The jump host's own credentials (password, key, or agent) come from the saved jump session, so you don't re-enter them.
- Jump-session selection filters out RDP sessions (no SSH tunnel to forward through) and prevents circular references (A jumps through B jumps through A).

### Internal

- New `buildHopConfig()` helper in `main.js` centralizes the "useAgent → agent-pipe → key → password" auth resolution so both the target hop and the jump hop use the same code path.
- The target client's host-key verifier runs over the tunneled socket — the jump host can't impersonate the target because the target's own host key is still checked at handshake time.

### Not included in this version

- **Multi-hop chains (bastion → relay → target).** Single-hop only for now. If the jump host itself has a jump host configured, that second-level jump is ignored. Enough for the common bastion case; multi-hop can be added later if the need comes up.

## [0.19.24] — 2026-11

### Changed

- **Sidebar collapse button moved to the top-right corner of the sidebar card** (out of the Sessions action-button cluster), with a clear `<` chevron icon. Everything else about sidebar collapse is unchanged — same 44px strip, same expand button on the strip.

### Added

- **Reset display button** in Settings → Layout. Restores the sidebar to visible, the file-transfer panel to visible, and the file-panel width to its startup default of 340px. One-click way back to the stock layout.

### Reverted

- **v0.19.22 & v0.19.23 experimental sidebar behavior rolled back.** Those releases tried to fully hide the sidebar and move the expand toggle to the title bar. Behavior is back to v0.19.21: sidebar collapses to the familiar 44px strip with its own expand button.

## [0.19.21] — 2026-11

### Fixed

- **Sidebar collapse broke the whole layout.** v0.19.20's sidebar collapse relied on CSS cascade alone to hide the full sidebar card when the collapsed strip was shown. Under some render conditions both were visible at once, leaving 4 children trying to fit in 3 grid columns — the sidebar got squished to ~20px with vertically-wrapped text, and the file-transfer panel bounced into the center. Now the renderer toggles `.hidden` on each element directly, and the CSS uses `!important` as a safety net.

## [0.19.20] — 2026-11

### Added

- **Collapsible left sidebar.** Click the new `«` button in the SESSIONS header (or press `Ctrl+\`) to collapse the sidebar to a thin 44px strip, freeing up horizontal space for the terminal. A matching `»` button on the strip expands it back. Great on 13" laptop screens where every pixel of terminal width helps. The collapsed state persists across launches.
- **Resizable file-transfer panel.** The right-hand FILE TRANSFER panel can now be resized by dragging its left edge. Drag left to make it wider (useful for long remote filenames and deep folder trees); drag right to give the terminal more room. Min 280px, max 600px. The chosen width persists across launches. The existing `Ctrl+B` show/hide toggle still works unchanged.

### Fixed

- **Updater error overflow in Settings.** The `Check for updates now` button in Settings used to dump the entire HTTP error (headers, stack trace, the lot) into the status label when something went wrong, taking over the whole Settings panel. Status messages are now truncated to one line and translated into friendly English (`No updates available (release metadata missing)` instead of a 500-character error dump).

## [0.19.19] — 2026-11

### Added

- **Automatic update checking on startup.** ShellSync now checks the GitHub Releases page (`LetsGetCracking/shellsync`) a few seconds after launch to see whether a newer version is available. If one is, it quietly downloads the installer in the background and shows a non-blocking banner in the bottom-right corner when it's ready. Click **Restart & install** to apply, or **Skip this version** to dismiss that specific release (newer ones still prompt).
- **Settings → Updates section.** New toggle "Check for updates on startup" (default on) lets you opt out of the automatic check if you'd rather run unpatched. A **Check for updates now** button polls GitHub on demand, so you don't have to wait for the next launch.
- **electron-updater integration.** New `electron-updater` dependency (v6.3.9) handles signature verification, differential downloads where possible, and quit-and-install orchestration. Auto-update is disabled in dev mode (`npm start`) — only packaged builds check for updates, so developer workflows aren't disturbed.

### Build notes

- Each GitHub Release must now include **both** the `.exe` installer and the `latest.yml` metadata file auto-generated by `electron-builder` in `dist/`. Without `latest.yml`, the updater can't verify integrity and will silently skip. Future `gh release create` commands need both files.

## [0.19.18] — 2026-11

### Added

- **Sudo mode for the SFTP file browser.** When the remote browser returns "Permission denied" on a folder, you can now click **View with sudo** to list that folder via `sudo find` through the shell channel — same result as running `sudo ls -la /home/other-user` in the terminal, but visible in the GUI. Useful when you have sudo privileges and need to look at folders owned by other users (admin workflows). The password is sent only via `sudo -S` stdin on the exec stream (never through command arguments, so it doesn't appear in `/proc/<pid>/cmdline`), kept in renderer memory for the session only (never written to disk), and cleared when the session closes. A bright orange SUDO banner appears across the remote pane so you can't forget you're in elevated mode. Click **Exit** in the banner to return to normal SFTP.

### Not included in this version

- **File transfers in sudo mode are not yet supported.** Only directory listing works through sudo right now. Upload/download in elevated mode would need to dance through `/tmp` with a sudo mv/cp — buildable but adds significant complexity. For now, if you need to copy files out of a sudo-elevated folder, use the terminal with `sudo cp` to a world-readable staging folder first.

### Changed

- `showPromptDialog` now supports `password: true` to render the input as a masked password field (used by the Sudo mode flow).

## [0.19.17] — 2026-11

### Changed

- **Permission-denied hint now names the core misconception directly.** The "Why?" explanation in the file browser's permission-denied error has been reworded to lead with "Having sudo is not the same as being root." Users running into this error for the first time often say "but I have root access" — meaning they have sudo privileges — and the previous wording didn't call that out clearly. Also softened the "connect as root" option to note it requires `PermitRootLogin` in `sshd_config` and is a security choice.

## [0.19.16] — 2026-11

### Changed

- **File browser errors now explain what's happening.** "Permission denied" from SFTP (the most common confusing case) now includes a short hint explaining that the file browser runs as your SSH login user and doesn't elevate with `sudo`, with options to work around it (use the terminal with `sudo`, connect as a different user, or connect as `root`). "No such file" / "not found" errors get a short hint too. Prevents the "I have sudo, why can't I see this folder?" confusion.

## [0.19.15] — 2026-11

### Added

- **[SECURITY] Lock ShellSync on demand from the user icon menu.** Clicking the user avatar in the top-right of the title bar now opens a small dropdown with a **Lock ShellSync** option. Picking it immediately shows the App Login lock screen so you can walk away from your desk without leaving an open SSH window behind. If App Login hasn't been set up yet, the menu item explains that a password is needed first and offers to open Settings for you (you can't lock what isn't passworded). Pairs with the existing auto-lock-on-inactivity timer from v0.19.1 — auto-lock covers "I forgot to lock it", and this menu item covers "I'm getting up right now".

## [0.19.14] — 2026-10

### Fixed

- **macOS build is now properly ad-hoc signed.** v0.19.13's build config set `identity: null` on the Mac target, which told electron-builder to skip code signing entirely. The resulting `.app` had Identifier `Electron` (the raw framework identifier) instead of `com.example.shellsync`, no sealed resources, and an unbound Info.plist. Modern macOS XProtect sees that shape as "tampered Electron bundle" and quarantines the app on launch (shown as "Malware Blocked and Moved to Trash"). Fix: removed `identity: null` so electron-builder stops skipping signing, and added an explicit `codesign --force --deep --sign -` post-build step so the resulting bundle has a correct ad-hoc signature with the proper identifier and sealed resources. XProtect no longer flags it.

### Added

- **Proper macOS icon.** The build now ships `build/icon.icns` (generated from the existing Windows icon) so the Mac app uses the ShellSync icon in Finder, Dock, and the App Switcher instead of the generic Electron icon.

## [0.19.13] — 2026-10

### Added

- **macOS support (Apple Silicon).** The build now produces a `.dmg` for M-series Macs via `npm run build:mac`. On macOS, the RDP toggle in the New Session dialog is hidden (since `mstsc.exe` is Windows-only); existing RDP sessions still appear in the sidebar (with a strikethrough on the badge) so a user who syncs `sessions.json` between Windows and Mac doesn't lose data, but clicking one shows a "RDP only works on Windows" toast. SSH and SFTP both work on Mac exactly as they do on Windows — the ssh2 Node library is platform-independent. First Mac build is unsigned; code signing + notarization will come later.
- **`build:win` and `build:mac` npm scripts.** Explicit per-platform build commands so you can be clear about which target you're producing. `npm run build` still defaults to Windows for back-compat.

## [0.19.12] — 2026-10

### Removed

- **Active Directory sign-in (introduced briefly in v0.19.11) has been removed.** Reverted to the v0.19.10 behaviour: App Login + local password only, no LDAP client, no AD settings section. If you ran v0.19.11 and had AD config saved, the old block in `%APPDATA%\ShellSync\settings.json` (`"ad": { ... }`) is simply ignored now — nothing reads it. Safe to delete that block manually if you want a clean file, but not required.

## [0.19.10] — 2026-10

### Added

- **Reorder saved commands.** Each row in the Saved commands dialog now has up/down arrow buttons alongside Edit/Delete, so you can rearrange snippets into whatever order makes sense. The up arrow is disabled on the first row and down on the last, so you can't accidentally move an entry off the ends. Order persists with the session data like the snippets themselves.

## [0.19.9] — 2026-10

### Added

- **Saved commands per session.** Right-click any SSH session → **Saved commands...** opens a dialog where you can store frequently-used command snippets with a name. Click a snippet's title to open the standard multi-line paste preview with the command pre-filled — tweak it if you need, confirm to run through the smart paste engine (so heredocs, auto-execute-last-line, and everything else from v0.19.7–v0.19.8 all work). Snippets persist with the session data, so they survive restarts and travel through session exports/imports.

## [0.19.8] — 2026-09

### Fixed

- **Smart paste no longer hangs on heredocs and multi-line shell constructs.** Previously, pasting something like `cat > file <<'EOF'\n...\nEOF` would freeze with the banner "Still waiting for the shell prompt (line 1/4)". The engine was splitting on newlines and waiting for the normal shell prompt between lines, but a heredoc puts bash into "continuation mode" showing `>` as the prompt instead — the engine didn't recognize that and got stuck forever. Also affected: commands using trailing-backslash line continuation (`foo \\\n  --bar`) and unbalanced quotes spanning multiple lines. Now the paste engine detects these constructs in the preview text and sends the whole paste as one atomic chunk, which is how SolarPuTTY handles everything. Normal multi-command sequences (`cd ~; ls; docker compose up`) still use the smart line-by-line engine with prompt detection, so long-running commands still work correctly.

## [0.19.7] — 2026-09

### Fixed

- **Smart paste now executes the last line automatically.** Previously, multi-line pastes would run every line EXCEPT the last one, which was just typed into the prompt for the user to press Enter on. The comment in the code claimed this matched SolarPuTTY, but SolarPuTTY actually auto-executes the last line — the comment was wrong. This was especially annoying for setup scripts ending in `docker compose up`, `sudo systemctl restart`, or similar — you'd watch the whole script run except the last, most important command. Now every pasted line, including the last, gets its Enter automatically.

## [0.19.6] — 2026-09

### Fixed

- **The actual root cause of the bottom-row clipping bug.** v0.18.2, v0.19.4, and v0.19.5 all took different swings at this without solving it. The real issue was a classic flexbox gotcha: `#main` (which contains the tab bar, terminal, and status bar as a vertical stack) didn't have `min-height: 0`, so flexbox let it grow to fit its content instead of clamping it to the grid cell. When the terminal accumulated many rows of output, `#main` overflowed its cell downward and pushed the status bar past the visible viewport, hiding the last few rows of terminal text. Adding `min-height: 0` clamps `#main` properly — the status bar now sits at the bottom of its assigned space and the terminal is confined above it at every font size and every window height.

## [0.19.5] — 2026-09

### Fixed

- **Terminal text no longer bleeds through the status bar.** The bottom-row clipping issue that v0.18.2 through v0.19.4 tried to fix wasn't actually a FitAddon calculation problem — it was a CSS transparency issue. The status bar at the bottom (showing the connection info like `user@host`) had no background, so any partial row the terminal rendered underneath it showed through, making it look like the last line was being cut off. Now the status bar has a solid opaque background and sits above the terminal in z-order. Applies at every font size.

## [0.19.4] — 2026-09

### Fixed

- **Last row of terminal output no longer gets clipped after changing font size.** Previously, using Ctrl+Scroll to zoom or changing the font in Settings could leave the bottom row half-cut-off. The fix in v0.18.2 (extra bottom padding) worked at one specific font size but drifted at others. Root cause: xterm sometimes needs two paint cycles to fully stabilize character-cell metrics after a font-size change; FitAddon was running with stale measurements on the first cycle. Now we fit twice — once immediately and once ~50ms later — so the row count is always correct after a font change, regardless of size.

## [0.19.3] — 2026-09

### Fixed

- **Stats panel readability fix now actually applies to CPU and RAM.** v0.19.2 lightened the caption text under stats, but the change only took effect on the Disk row — CPU and RAM use a more-specific "compact" layout that had its own color override I missed. Fixed the override too, so all three rows now use the same readable color.

## [0.19.2] — 2026-09

### Changed

- **Stats panel detail text is now more readable.** The small gray captions under Disk / CPU / RAM (`8.8 GB / 14.7 GB · 5.1 GB free`, `4 cores`, memory totals) were using the third-tier text color, which was hard to read against the dark background. Bumped up one tier — still visually secondary to the label and percentage above it, but now legible without squinting.

## [0.19.1] — 2026-09

### Changed

- **Auto-lock timeout is now configurable.** Previously hardcoded to 15 minutes. New numeric field in Settings under App Login — enter any number of minutes (default 15), or **0 to never re-lock during a session**. Changes take effect immediately without needing to restart the app.

## [0.19.0] — 2026-09

### Fixed

- **Title bar version was hardcoded to `v0.15.3` and never updated.** The version number in the top-right corner of the app was a static string in `index.html` that hadn't been touched since v0.15.3 shipped — meaning every version from v0.16.0 through v0.18.2 was running correctly, but the UI was lying about which one you had installed. Caused several hours of confused debugging when the installer appeared to "not upgrade" the app. Now reads from Electron's `app.getVersion()` at runtime, so the number in the title bar always matches `package.json` and can never go stale again.

### Added

- **[SECURITY] Auto-lock after inactivity.** When App Login is enabled, ShellSync now re-shows the lock screen after 15 minutes of no user activity (mouse, keyboard, or terminal input). SSH sessions themselves keep running in the background — only the UI is gated. Unlocking resumes exactly where you left off. Fixes a real weakness where App Login was effectively no protection once unlocked for a session that ran all day.

- **[SECURITY] App Login rate-limiting.** After the 3rd failed password attempt, ShellSync imposes an escalating delay: 2s, then 4s, 8s, 16s, capped at 30s. Prevents brute-force guessing if someone gets their hands on your unlocked machine. Delays reset on successful login and don't persist across restarts (so a legitimate user who forgets their password isn't locked out permanently).

- **SSH audit log.** Successful SSH connections are now recorded in `%APPDATA%\ShellSync\ssh-log.jsonl` — one JSON line per connect with timestamp, host, port, username, and which auth method was used. Complements the existing RDP log. Useful for the "who connected to what when" question.

## [0.18.2] — 2026-09

### Fixed

- **Terminal bottom-row clipping.** The last line of terminal output was being clipped in half due to fractional-pixel drift in xterm's FitAddon row calculation. Bumped bottom padding to give the calculation slack. Costs one row of visible height for a fully legible cursor line.

## [0.18.1] — 2026-08

### Changed

- **Terminal Colors settings section now has a clarifying note** explaining these settings only change the SSH terminal, not the whole app UI. Purely UX; no behavior change.

## [0.18.0] — 2026-08

### Added

- **Windows Light preset.** A seventh built-in terminal theme matching Microsoft's Windows Terminal "Windows 11 Light" palette.
- **Save-your-own custom presets.** Save the current terminal colors under a name; appears in a custom preset row with a magenta-tinted outline. Right-click to delete. Includes overwrite protection.

## [0.17.6] — 2026-08

### Fixed

- **Stats polling no longer stacks parallel exec channels on slow servers.** Added an in-flight flag with try/finally guard.
- **`ssh:connect` no longer leaks an ssh2 Client instance on a bad key path.** Reordered so the key file is read before the Client is constructed.

## [0.17.5] — 2026-08

### Fixed

- **Duplicate keystrokes bug.** `term.onData` and `term.onResize` weren't being disposed on reconnect. xterm.js's `onData` is additive — each reconnect stacked another listener. After one reconnect, every keystroke was being sent to the SSH stream twice (`sudo` appeared as `ssuuddoo`). Fixed by pushing both disposables into the cleanup array.

## [0.17.4] — 2026-08

Reliability and correctness patch. No new features.

### Fixed

- **[SECURITY] Atomic file writes.** `writeJson` now writes to a sibling temp file and renames it over the target — NTFS rename is atomic, so a crash or power loss mid-write can no longer corrupt `settings.json`, `sessions.json`, or `known_hosts.json`.
- **"Duplicate tab" actually duplicates now** instead of switching to the existing tab.
- **App Login state can't go stale in the renderer.** Renderer strips `appLogin` from cached settings on load. The only correct way to check state is `loginStatus()`.
- **`_encryptionFailed` flag no longer persists to disk.** Was causing repeated "encryption failed" warnings for users on systems without DPAPI.
- **Closing a tab mid-paste no longer leaks memory** for 30 seconds.

## [0.17.3] — 2026-08

### Fixed

- **[SECURITY] App Login enable + Settings save no longer wipes the credential.** The renderer's stale in-memory `appLogin` was overwriting freshly-saved credentials on disk. `settings:set` now unconditionally ignores `appLogin` from renderer payloads.

## [0.17.2] — 2026-08

### Fixed

- **Session dialog showed both SSH and RDP fields at once.** The `.hidden` class was applied but no CSS rule was hiding the elements. Added scoped selectors.
- **Terminal text ran flush against the right edge; scrollbar overlapped the last few columns.** Added `scrollbar-gutter: stable` and bumped right padding.

### Changed

- **Session dialog title for new sessions** now reads "New SSH or RDP Session" instead of switching between the two.
- **Clicking outside the session dialog closes it.** Matches the settings dialog behavior.

## [0.17.1] — 2026-08

### Added

- **Smart paste with prompt awareness.** Prompt-learning engine sends multi-line pastes one line at a time, waiting for the shell prompt to actually return between lines. Detects `sudo` / SSH password prompts mid-paste and pauses with a banner until you type the password and the shell prompt returns. Matches SolarPuTTY's behavior.

## [0.17.0] — 2026-08

### Added

- **Multi-line paste preview dialog.** Multi-line pastes now show a preview before executing, with an option to strip leading `sudo` from each line.

## [0.16.2] — 2026-08

### Changed

- Removed the old smart-paste engine in favor of raw passthrough (superseded by v0.17.1's proper implementation).

## [0.16.1] — 2026-08

### Fixed

- **[SECURITY] App Login persistence.** First attempt at the settings-merge fix — the merge logic in `settings:set` was preserving disk-side `appLogin` when the renderer omitted the key.

## [0.16.0] — 2026-08

### Added

- **RDP session support.** RDP sessions live in the same session tree as SSH. Launches via native `mstsc.exe`, credentials go to Windows Credential Manager via `cmdkey.exe`. Session dialog gets an SSH/RDP toggle. Delete an RDP session with saved credentials → pre-checked "Also remove saved Windows credentials?" checkbox.

## Earlier versions

Development from v0.1 through v0.15 was iterative and pre-public. Highlights of features that shipped during that period:

- v0.15.3 — Prompt-learning smart paste (superseded by v0.17.1)
- v0.15.0 — App Login (application password gate on startup)
- v0.14.0 — SFTP dual-pane file browser with FileZilla-style transfer confirm
- v0.13.0 — Real-time server stats via batched SSH exec
- v0.12.0 — DPAPI-encrypted session passwords via Electron `safeStorage`
- v0.11.0 — Host-key TOFU verification and Known Hosts manager
- v0.10.0 — SSH agent support (Windows OpenSSH, Pageant)
- v0.9.0 — Theme presets and customizable dark theme
- v0.8.0 — Custom themed dropdown components
- v0.7.0 — Frameless title bar with glassmorphism UI
- v0.6.0 — Multi-session tabbed terminals
- v0.5.0 — Three-column floating-card layout
- v0.1–v0.4 — Initial Electron + xterm.js + ssh2 foundation

Detailed changelogs for these versions weren't kept.

---

[0.18.2]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.18.2
[0.18.1]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.18.1
[0.18.0]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.18.0
[0.17.6]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.17.6
[0.17.5]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.17.5
[0.17.4]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.17.4
[0.17.3]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.17.3
[0.17.2]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.17.2
[0.17.1]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.17.1
[0.17.0]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.17.0
[0.16.2]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.16.2
[0.16.1]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.16.1
[0.16.0]: https://github.com/LetsGetCracking/shellsync/releases/tag/v0.16.0
