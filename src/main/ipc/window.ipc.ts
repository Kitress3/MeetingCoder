import { BrowserWindow, shell, type IpcMain, type IpcMainInvokeEvent } from 'electron';
import { IPC_CHANNELS } from '@shared/constants/app.constants';
import { pathExists } from '@utils/file';

type WindowIpcOptions = {
  onCompleteClose?: (window: BrowserWindow) => void;
};

const withSenderWindow = (
  event: IpcMainInvokeEvent,
  action: (window: BrowserWindow) => void
): void => {
  const window = BrowserWindow.fromWebContents(event.sender);

  if (!window) {
    throw new Error('Unable to resolve BrowserWindow from IPC sender.');
  }

  action(window);
};

export const registerWindowIpc = (ipcMain: IpcMain, options: WindowIpcOptions = {}): void => {
  ipcMain.handle(IPC_CHANNELS.window.close, (event) => {
    withSenderWindow(event, (window) => window.close());
  });

  ipcMain.handle(IPC_CHANNELS.window.minimize, (event) => {
    withSenderWindow(event, (window) => window.minimize());
  });

  ipcMain.handle(IPC_CHANNELS.window.openPath, async (_event, targetPath: string) => {
    const resolvedPath = targetPath?.trim();

    if (!resolvedPath) {
      return {
        ok: false,
        error: 'No path was provided.'
      };
    }

    if (!(await pathExists(resolvedPath))) {
      return {
        ok: false,
        error: `Path does not exist: ${resolvedPath}`
      };
    }

    const openError = await shell.openPath(resolvedPath);

    return {
      ok: !openError,
      error: openError || null
    };
  });

  ipcMain.handle(IPC_CHANNELS.window.completeClose, (event) => {
    withSenderWindow(event, (window) => options.onCompleteClose?.(window));
  });
};
