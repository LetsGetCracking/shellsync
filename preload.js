const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // v0.19.13: expose the running OS to the renderer so platform-specific
  // UI (e.g. hiding RDP options on macOS, where mstsc.exe doesn't exist)
  // can be toggled without IPC round-trips. Values: 'win32', 'darwin', 'linux'.
  platform: process.platform,

  getSettings: () => ipcRenderer.invoke('settings:get'),
  loginStatus: () => ipcRenderer.invoke('login:status'),
  loginEnable: (password) => ipcRenderer.invoke('login:enable', { password }),
  loginDisable: (password) => ipcRenderer.invoke('login:disable', { password }),
  loginVerify: (password, code) => ipcRenderer.invoke('login:verify', { password, code }),
  // v0.20.0: Two-factor authentication
  twoFactorStatus: () => ipcRenderer.invoke('twoFactor:status'),
  twoFactorPrepareNew: (accountLabel) => ipcRenderer.invoke('twoFactor:prepareNew', { accountLabel }),
  twoFactorPrepareExisting: (secret, accountLabel) => ipcRenderer.invoke('twoFactor:prepareExisting', { secret, accountLabel }),
  twoFactorEnable: (password, secret, code) => ipcRenderer.invoke('twoFactor:enable', { password, secret, code }),
  twoFactorDisable: (password, code) => ipcRenderer.invoke('twoFactor:disable', { password, code }),
  setSettings: (data) => ipcRenderer.invoke('settings:set', data),
  getSessions: () => ipcRenderer.invoke('sessions:get'),
  getSessionsHealStatus: () => ipcRenderer.invoke('sessions:heal-status'),
  setSessions: (data) => ipcRenderer.invoke('sessions:set', data),
  getSessionPassword: (id) => ipcRenderer.invoke('sessions:get-password', id),
  // v0.19.34: per-session sudo password (for the terminal auto-fill flow)
  getSessionSudoPassword: (id) => ipcRenderer.invoke('sessions:get-sudo-password', id),
  migrationStatus: () => ipcRenderer.invoke('migration:status'),
  migrationRun: () => ipcRenderer.invoke('migration:run'),

  // Known hosts (host-key verification)
  knownHostsList: () => ipcRenderer.invoke('knownhosts:list'),
  knownHostsRemove: (hostname, port) => ipcRenderer.invoke('knownhosts:remove', { hostname, port }),
  knownHostsRemoveAll: () => ipcRenderer.invoke('knownhosts:remove-all'),
  knownHostsImportOpenSsh: () => ipcRenderer.invoke('knownhosts:import-openssh'),
  knownHostsImportStatus: () => ipcRenderer.invoke('knownhosts:import-status'),

  // Host verify — subscribe to prompts from main, respond via IPC
  onHostVerifyPrompt: (cb) => sub('host-verify:prompt', cb),
  hostVerifyRespond: (promptId, accept, remember) =>
    ipcRenderer.send('host-verify:respond', { promptId, accept, remember }),

  sshConnect: (opts) => ipcRenderer.invoke('ssh:connect', opts),
  sshWrite: (sessionId, data) => ipcRenderer.send('ssh:write', { sessionId, data }),
  sshResize: (sessionId, cols, rows) => ipcRenderer.send('ssh:resize', { sessionId, cols, rows }),
  sshDisconnect: (sessionId) => ipcRenderer.send('ssh:disconnect', { sessionId }),
  sshExec: (sessionId, command) => ipcRenderer.invoke('ssh:exec', { sessionId, command }),

  // RDP session support (delegates to native Windows mstsc.exe + cmdkey.exe)
  rdpLaunch: (session) => ipcRenderer.invoke('rdp:launch', session),
  rdpSaveCredentials: (data) => ipcRenderer.invoke('rdp:saveCredentials', data),
  rdpDeleteCredentials: (data) => ipcRenderer.invoke('rdp:deleteCredentials', data),

  // window controls (custom title bar)
  winMinimize: () => ipcRenderer.send('window:minimize'),
  winMaximizeToggle: () => ipcRenderer.send('window:maximize-toggle'),
  winClose: () => ipcRenderer.send('window:close'),
  winIsMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  onWindowState: (cb) => sub('window:state', cb),
  onSshData: (sessionId, cb) => sub(`ssh:data:${sessionId}`, cb),
  onSshClose: (sessionId, cb) => sub(`ssh:close:${sessionId}`, cb),
  onSftpReady: (sessionId, cb) => sub(`ssh:sftp-ready:${sessionId}`, cb),
  onSftpError: (sessionId, cb) => sub(`ssh:sftp-error:${sessionId}`, cb),
  onSftpProgress: (sessionId, cb) => sub(`sftp:progress:${sessionId}`, cb),

  sftpList: (sessionId, remotePath) => ipcRenderer.invoke('sftp:list', { sessionId, remotePath }),
  // v0.19.18: elevated listing via sudo (called after SFTP returns Permission Denied)
  sftpSudoList: (sessionId, path, sudoPassword) => ipcRenderer.invoke('sftp:sudoList', { sessionId, path, sudoPassword }),
  sftpExistsBatch: (sessionId, remotePaths) => ipcRenderer.invoke('sftp:exists-batch', { sessionId, remotePaths }),
  sftpMkdir: (sessionId, remotePath) => ipcRenderer.invoke('sftp:mkdir', { sessionId, remotePath }),
  sftpDelete: (sessionId, remotePath, isDirectory) => ipcRenderer.invoke('sftp:delete', { sessionId, remotePath, isDirectory }),
  sftpRename: (sessionId, from, to) => ipcRenderer.invoke('sftp:rename', { sessionId, from, to }),
  sftpUpload: (sessionId, localPath, remotePath) => ipcRenderer.invoke('sftp:upload', { sessionId, localPath, remotePath }),
  sftpDownload: (sessionId, remotePath, localPath) => ipcRenderer.invoke('sftp:download', { sessionId, remotePath, localPath }),

  localHome: () => ipcRenderer.invoke('local:home'),
  localList: (localPath) => ipcRenderer.invoke('local:list', { localPath }),
  localExistsBatch: (localPaths) => ipcRenderer.invoke('local:exists-batch', { localPaths }),
  localMkdir: (localPath) => ipcRenderer.invoke('local:mkdir', { localPath }),
  localDelete: (localPath, isDirectory) => ipcRenderer.invoke('local:delete', { localPath, isDirectory }),
  localRename: (from, to) => ipcRenderer.invoke('local:rename', { from, to }),
  localJoin: (base, name) => ipcRenderer.invoke('local:join', { base, name }),
  localDirname: (p) => ipcRenderer.invoke('local:dirname', { p }),
  localPickDir: () => ipcRenderer.invoke('local:pick-dir'),
  localShowInFolder: (p) => ipcRenderer.invoke('local:show-in-folder', { p }),

  importSshConfig: () => ipcRenderer.invoke('sshconfig:import'),
  exportSessions: (sessions) => ipcRenderer.invoke('sessions:export', sessions),
  importSessions: () => ipcRenderer.invoke('sessions:import'),

  // v0.19.0: expose the runtime app version so the UI can display it
  // instead of a hardcoded string that goes stale. Reads from
  // Electron's app.getVersion() which reads package.json at startup.
  getAppVersion: () => ipcRenderer.invoke('app:get-version'),

  // v0.19.26: SSH key manager
  keysList: () => ipcRenderer.invoke('keys:list'),
  keysGenerate: (name, comment) => ipcRenderer.invoke('keys:generate', { name, comment }),
  keysImport: (name) => ipcRenderer.invoke('keys:import', { name }),
  keysDelete: (name) => ipcRenderer.invoke('keys:delete', { name }),
  keysGetPublic: (name) => ipcRenderer.invoke('keys:getPublic', { name }),
  keysDeploy: (name, targetSessionId, password) => ipcRenderer.invoke('keys:deploy', { name, targetSessionId, password }),
  // v0.19.32: passwordless sudo setup wizard
  sudoSetupPasswordless: (targetSessionId, password) => ipcRenderer.invoke('sudo:setupPasswordless', { targetSessionId, password }),

  // v0.19.19: auto-updater controls + event subscriptions.
  // Events fire on their own lifecycle: checking → available/not-available
  // → progress (if downloading) → downloaded. Error can fire at any point.
  updaterStatus: () => ipcRenderer.invoke('updater:status'),
  updaterCheck: () => ipcRenderer.invoke('updater:check'),
  updaterInstall: () => ipcRenderer.invoke('updater:install'),
  updaterSkipVersion: (version) => ipcRenderer.invoke('updater:skipVersion', { version }),
  onUpdaterChecking: (cb) => sub('updater:checking', cb),
  onUpdaterAvailable: (cb) => sub('updater:available', cb),
  onUpdaterNotAvailable: (cb) => sub('updater:not-available', cb),
  onUpdaterProgress: (cb) => sub('updater:progress', cb),
  onUpdaterDownloaded: (cb) => sub('updater:downloaded', cb),
  onUpdaterError: (cb) => sub('updater:error', cb),
});

function sub(channel, cb) {
  const listener = (_e, ...args) => cb(...args);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}
