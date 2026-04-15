import type { IpcMain } from 'electron';
import { IPC_CHANNELS } from '@shared/constants/app.constants';
import type { SettingsUpdateInput } from '@shared/types/settings';
import type { DeviceService } from '@services/audio/device.service';
import type { SettingsService } from '@services/settings/settings.service';
import { getLocalTranscriptionPreflight } from '@services/transcription/local-whisper.transcriber';

export const registerSettingsIpc = (
  ipcMain: IpcMain,
  settingsService: SettingsService,
  deviceService: DeviceService
): void => {
  ipcMain.handle(IPC_CHANNELS.settings.get, () => settingsService.get());
  ipcMain.handle(IPC_CHANNELS.settings.update, (_event, payload: SettingsUpdateInput) =>
    settingsService.update(payload)
  );
  ipcMain.handle(IPC_CHANNELS.settings.listDevices, () => deviceService.listDevices());
  ipcMain.handle(IPC_CHANNELS.settings.getLocalTranscriptionPreflight, () =>
    getLocalTranscriptionPreflight()
  );
};
