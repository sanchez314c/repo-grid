const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Scanning
  scanRepos: () => ipcRenderer.invoke('scan-repos'),
  getCachedResults: () => ipcRenderer.invoke('get-cached-results'),

  // Config
  getConfig: () => ipcRenderer.invoke('get-config'),
  updateConfig: (key, value) => ipcRenderer.invoke('update-config', key, value),
  selectScanDir: () => ipcRenderer.invoke('select-scan-dir'),

  // Export
  exportInventory: (data) => ipcRenderer.invoke('export-inventory', data),

  // Actions
  openInEditor: (repoPath) => ipcRenderer.invoke('open-in-editor', repoPath),
  openInTerminal: (repoPath) => ipcRenderer.invoke('open-in-terminal', repoPath),
  openInFileManager: (repoPath) => ipcRenderer.invoke('open-in-file-manager', repoPath),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  openRepoGithub: (url) => ipcRenderer.invoke('open-repo-github', url),

  // Window controls
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),

  // Event listeners — removeAllListeners before re-registering to prevent memory leaks
  // if the API is called multiple times (e.g. hot reload)
  onScanProgress: (callback) => {
    ipcRenderer.removeAllListeners('scan-progress');
    ipcRenderer.on('scan-progress', (event, data) => callback(data));
  },
  onScanComplete: (callback) => {
    ipcRenderer.removeAllListeners('scan-complete');
    ipcRenderer.on('scan-complete', (event, data) => callback(data));
  },
  onScanError: (callback) => {
    ipcRenderer.removeAllListeners('scan-error');
    ipcRenderer.on('scan-error', (event, error) => callback(error));
  },
});
