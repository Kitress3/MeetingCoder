import { BrowserWindow, shell } from 'electron';
import { join } from 'node:path';

export const createMainWindow = (): BrowserWindow => {
  const preloadPath = join(__dirname, '../preload/index.cjs');
  const window = new BrowserWindow({
    width: 420,
    height: 720,
    minWidth: 400,
    minHeight: 640,
    frame: false,
    roundedCorners: true,
    titleBarStyle: 'hidden',
    alwaysOnTop: false,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#020617',
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  console.log('[main] creating window with preload:', preloadPath);

  window.on('ready-to-show', () => window.show());

  window.webContents.on('console-message', (_event, _level, message) => {
    console.log('[renderer console]', message);
  });

  window.webContents.on('did-finish-load', () => {
    console.log('[main] renderer finished load');
    void window.webContents
      .executeJavaScript(
        'JSON.stringify({ hasApi: Boolean(window.api), bridgeStatus: window.__bridgeStatus ?? null })'
      )
      .then((result) => console.log('[main] bridge probe:', result))
      .catch((error) => console.error('[main] bridge probe failed:', error));
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'));
  }

  return window;
};
