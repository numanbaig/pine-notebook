import { app, BrowserWindow, nativeImage } from 'electron';
import fs from 'fs';
import path from 'path';
import { initDatabase, persistDatabase } from './database';
import { registerIpcHandlers } from './ipc-handlers';

let mainWindow: BrowserWindow | null = null;
let closeFlushInProgress = false;

function getIconPath(): string | undefined {
  const candidates: string[] = [];
  if (app.isPackaged) {
    candidates.push(path.join(process.resourcesPath, 'icon.png'));
  } else {
    candidates.push(path.join(__dirname, '../../../resources/icon.png'));
    candidates.push(path.join(process.cwd(), 'resources', 'icon.png'));
  }
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

/** macOS Dock ignores BrowserWindow `icon`; set explicitly so dev + window icon match `resources/icon.png`. */
function setMacDockIcon(iconPath: string | undefined) {
  if (process.platform !== 'darwin' || !iconPath) return;
  try {
    const img = nativeImage.createFromPath(iconPath);
    if (!img.isEmpty()) {
      app.dock.setIcon(img);
    }
  } catch {
    /* ignore */
  }
}

function createWindow() {
  const icon = getIconPath();
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    titleBarStyle: 'hiddenInset',
    /* Match app chrome; reduces bright white flash before web content paints */
    backgroundColor: '#ecf5f0',
    ...(icon ? { icon } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (!app.isPackaged && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    // main.js is at dist/main/main/main.js; Vite outputs to dist/renderer/index.html
    mainWindow.loadFile(path.join(__dirname, '../../renderer/index.html'));
  }

  mainWindow.on('close', async (e) => {
    if (closeFlushInProgress) return;
    e.preventDefault();
    closeFlushInProgress = true;
    const win = mainWindow;
    const wc = win?.webContents;
    if (wc && !wc.isDestroyed()) {
      try {
        await wc.executeJavaScript(
          'window.__notebookFlush ? window.__notebookFlush() : Promise.resolve()'
        );
      } catch (err) {
        console.error('Pine Notebook flush before close failed:', err);
      }
    }
    persistDatabase();
    closeFlushInProgress = false;
    win?.destroy();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  await initDatabase();
  registerIpcHandlers();
  const iconPath = getIconPath();
  setMacDockIcon(iconPath);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  persistDatabase();
});

app.on('window-all-closed', () => {
  persistDatabase();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
