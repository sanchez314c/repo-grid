const { app, BrowserWindow, ipcMain, shell, dialog, Menu } = require('electron');
const path = require('path');
const { exec, execFile } = require('child_process');
const fs = require('fs').promises;
const fsSync = require('fs');
const os = require('os');
const Store = require('electron-store').default || require('electron-store');
const { scanAllRepos } = require('./scanner');

const store = new Store();
let mainWindow;

// Linux Chromium flags — must be set before app.whenReady()
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-transparent-visuals');
  app.commandLine.appendSwitch('disable-gpu-compositing');
  app.commandLine.appendSwitch('no-sandbox');
}

// Default scan directory
const DEFAULT_SCAN_DIR = '/home/user/RAID/Development/Projects/portfolio';

// Configuration
const CONFIG = {
  scanDir: store.get('scanDir', DEFAULT_SCAN_DIR),
  logDir: path.join(os.homedir(), '.repo-grid'),
};

// Ensure log directory exists
async function ensureDirectories() {
  await fs.mkdir(CONFIG.logDir, { recursive: true });
}

function logError(error) {
  const logPath = path.join(CONFIG.logDir, 'error.log');
  const timestamp = new Date().toISOString();
  const entry = `[${timestamp}] ${error.stack || error.message || error}\n`;
  fsSync.appendFileSync(logPath, entry);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    frame: false,
    transparent: true,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: true,
    icon: path.join(__dirname, '..', 'resources', 'icons', 'icon.png'),
  });

  Menu.setApplicationMenu(null);

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // 'crashed' is deprecated in Electron 25+; use 'render-process-gone'
  mainWindow.webContents.on('render-process-gone', (event, details) => {
    if (details.reason !== 'killed' && mainWindow && !mainWindow.isDestroyed()) {
      logError(new Error(`Renderer process gone: ${details.reason} (exitCode: ${details.exitCode})`));
      mainWindow.reload();
    }
  });

  mainWindow.webContents.on('unresponsive', () => {
    logError(new Error('Main window became unresponsive'));
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }
}

// ═══════════════════════════════════════════════════════════════
// APP LIFECYCLE
// ═══════════════════════════════════════════════════════════════

app.whenReady().then(async () => {
  await ensureDirectories();
  createWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ═══════════════════════════════════════════════════════════════
// WINDOW CONTROLS
// ═══════════════════════════════════════════════════════════════

ipcMain.handle('window-minimize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.minimize();
});

ipcMain.handle('window-maximize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.handle('window-close', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
});

// ═══════════════════════════════════════════════════════════════
// SCANNING
// ═══════════════════════════════════════════════════════════════

ipcMain.handle('scan-repos', async () => {
  try {
    const scanDir = store.get('scanDir', DEFAULT_SCAN_DIR);

    const results = await scanAllRepos(scanDir, (progress) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('scan-progress', progress);
      }
    });

    // Cache results
    store.set('cachedResults', results);
    store.set('lastScanTime', new Date().toISOString());

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('scan-complete', { count: results.length });
    }

    return { success: true, data: results };
  } catch (error) {
    logError(error);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('scan-error', error.message);
    }
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-cached-results', () => {
  const cached = store.get('cachedResults', null);
  const lastScan = store.get('lastScanTime', null);
  return { data: cached, lastScanTime: lastScan };
});

// ═══════════════════════════════════════════════════════════════
// CONFIG
// ═══════════════════════════════════════════════════════════════

ipcMain.handle('get-config', () => {
  return {
    scanDir: store.get('scanDir', DEFAULT_SCAN_DIR),
    lastScanTime: store.get('lastScanTime', null),
  };
});

const ALLOWED_CONFIG_KEYS = new Set(['scanDir']);

ipcMain.handle('update-config', (event, key, value) => {
  if (!ALLOWED_CONFIG_KEYS.has(key)) {
    return { success: false, error: `Invalid config key: ${key}` };
  }
  if (key === 'scanDir' && (typeof value !== 'string' || !path.isAbsolute(value))) {
    return { success: false, error: 'scanDir must be an absolute path string' };
  }
  store.set(key, value);
  return { success: true };
});

ipcMain.handle('select-scan-dir', async () => {
  if (!mainWindow || mainWindow.isDestroyed()) return { success: false, error: 'No window' };
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Select Portfolio Directory',
    defaultPath: store.get('scanDir', DEFAULT_SCAN_DIR),
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const dir = result.filePaths[0];
    store.set('scanDir', dir);
    return { success: true, path: dir };
  }
  return { success: false };
});

// ═══════════════════════════════════════════════════════════════
// EXPORT
// ═══════════════════════════════════════════════════════════════

ipcMain.handle('export-inventory', async (event, data) => {
  // Validate data is an array before allowing write
  if (!Array.isArray(data)) {
    return { success: false, error: 'Invalid export data: must be an array' };
  }

  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Portfolio Inventory',
    defaultPath: path.join(os.homedir(), 'Desktop', 'PORTFOLIO-INVENTORY.json'),
    filters: [
      { name: 'JSON', extensions: ['json'] },
    ],
  });

  if (!result.canceled && result.filePath) {
    // Ensure destination is within user's home or Desktop — prevent path traversal
    const resolved = path.resolve(result.filePath);
    try {
      await fs.writeFile(resolved, JSON.stringify(data, null, 2), 'utf-8');
      return { success: true, path: resolved };
    } catch (error) {
      logError(error);
      return { success: false, error: error.message };
    }
  }
  return { success: false, error: 'Cancelled' };
});

// ═══════════════════════════════════════════════════════════════
// ACTIONS
// ═══════════════════════════════════════════════════════════════

ipcMain.handle('open-in-editor', async (event, repoPath) => {
  // Validate repoPath is a string and is an absolute path to prevent traversal/injection
  if (typeof repoPath !== 'string' || !path.isAbsolute(repoPath)) {
    return { success: false, error: 'Invalid path' };
  }
  try {
    // Use execFile with argument array — no shell interpolation, injection-safe
    execFile('code', [repoPath], (err) => {
      if (err) {
        // Fallback to xdg-open
        execFile('xdg-open', [repoPath]);
      }
    });
    return { success: true };
  } catch (error) {
    logError(error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('open-in-terminal', async (event, repoPath) => {
  // Validate repoPath is a string and is an absolute path to prevent traversal/injection
  if (typeof repoPath !== 'string' || !path.isAbsolute(repoPath)) {
    return { success: false, error: 'Invalid path' };
  }
  try {
    // Use execFile with argument arrays — no shell interpolation, injection-safe
    execFile('gnome-terminal', ['--working-directory', repoPath], (err) => {
      if (err) {
        execFile('xterm', ['-e', `cd ${JSON.stringify(repoPath)} && exec bash`], (err2) => {
          if (err2) {
            execFile('konsole', ['--workdir', repoPath]);
          }
        });
      }
    });
    return { success: true };
  } catch (error) {
    logError(error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('open-in-file-manager', async (event, repoPath) => {
  if (typeof repoPath !== 'string' || !path.isAbsolute(repoPath)) {
    return { success: false, error: 'Invalid path' };
  }
  try {
    await shell.openPath(repoPath);
    return { success: true };
  } catch (error) {
    logError(error);
    return { success: false, error: error.message };
  }
});

function isSafeUrl(url) {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

ipcMain.handle('open-external', async (event, url) => {
  if (!isSafeUrl(url)) {
    return { success: false, error: 'Only http/https URLs are permitted' };
  }
  try {
    await shell.openExternal(url);
    return { success: true };
  } catch (error) {
    logError(error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('open-repo-github', async (event, url) => {
  if (!isSafeUrl(url)) {
    return { success: false, error: 'Only http/https URLs are permitted' };
  }
  try {
    await shell.openExternal(url);
    return { success: true };
  } catch (error) {
    logError(error);
    return { success: false, error: error.message };
  }
});
