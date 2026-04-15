import type { IpcMain } from 'electron';
import { IPC_CHANNELS } from '@shared/constants/app.constants';
import type { SessionService } from '@services/session/session.service';

export const registerSessionIpc = (ipcMain: IpcMain, sessionService: SessionService): void => {
  ipcMain.handle(IPC_CHANNELS.sessions.list, () => sessionService.listSessions());
  ipcMain.handle(IPC_CHANNELS.sessions.get, (_event, sessionId: string) =>
    sessionService.requireSession(sessionId)
  );
  ipcMain.handle(IPC_CHANNELS.sessions.clearAll, () => sessionService.clearAllSessions());
};
