import { app, BrowserWindow, desktopCapturer, ipcMain, session as electronSession } from 'electron';
import { IPC_CHANNELS } from '@shared/constants/app.constants';
import { DeviceService } from '@services/audio/device.service';
import { RecorderService } from '@services/audio/recorder.service';
import { SessionService } from '@services/session/session.service';
import { SettingsService } from '@services/settings/settings.service';
import { SummaryService } from '@services/summary/summary.service';
import { TranscriptionService } from '@services/transcription/transcription.service';
import { registerRecordingIpc } from './ipc/recording.ipc';
import { registerSessionIpc } from './ipc/session.ipc';
import { registerSettingsIpc } from './ipc/settings.ipc';
import { registerSummarizeIpc } from './ipc/summarize.ipc';
import { registerWindowIpc } from './ipc/window.ipc';
import { createMainWindow } from './window';

const INTERRUPTED_RECORDING_MESSAGE =
  'Recording was interrupted because the application was closed before Stop Recording completed.';
const INTERRUPTED_WITH_AUDIO_MESSAGE =
  'Recording was interrupted because the application was closed, but partial audio was saved.';
const CLOSE_FINALIZE_TIMEOUT_MS = 5000;

const registerWindowsLoopbackCapture = (): void => {
  if (process.platform !== 'win32') {
    return;
  }

  electronSession.defaultSession.setDisplayMediaRequestHandler(
    async (_request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({
          types: ['screen'],
          thumbnailSize: { width: 0, height: 0 }
        });
        const primarySource = sources[0];

        if (!primarySource) {
          console.error('[main] no desktop source available for Windows loopback capture');
          callback({});
          return;
        }

        callback({
          video: primarySource,
          audio: 'loopback'
        });
      } catch (error) {
        console.error('[main] failed to configure Windows loopback capture:', error);
        callback({});
      }
    },
    {
      useSystemPicker: false
    }
  );
};

const bootstrap = async (): Promise<void> => {
  const settingsService = new SettingsService();
  await settingsService.get();
  const sessionService = new SessionService({
    settingsService
  });
  await sessionService.repairInterruptedRecordings(INTERRUPTED_RECORDING_MESSAGE);
  const recorderService = new RecorderService(sessionService);
  const deviceService = new DeviceService();
  const transcriptionService = new TranscriptionService();
  const summaryService = new SummaryService();

  registerRecordingIpc(ipcMain, {
    recorderService,
    deviceService,
    sessionService,
    settingsService,
    transcriptionService,
    summaryService
  });
  registerSessionIpc(ipcMain, sessionService);
  registerSettingsIpc(ipcMain, settingsService, deviceService);
  registerWindowsLoopbackCapture();
  let allowWindowClose = false;
  let closeFinalizeInProgress = false;
  let closeFinalizeTimeout: NodeJS.Timeout | null = null;

  const completeWindowClose = (window: BrowserWindow) => {
    if (closeFinalizeTimeout) {
      clearTimeout(closeFinalizeTimeout);
      closeFinalizeTimeout = null;
    }

    allowWindowClose = true;
    closeFinalizeInProgress = false;
    window.close();
  };

  registerWindowIpc(ipcMain, {
    onCompleteClose: (window) => completeWindowClose(window)
  });
  registerSummarizeIpc(
    ipcMain,
    summaryService,
    sessionService,
    transcriptionService,
    settingsService
  );

  const mainWindow = createMainWindow();

  mainWindow.on('close', (event) => {
    if (allowWindowClose) {
      return;
    }

    if (recorderService.getState() !== 'recording') {
      return;
    }

    event.preventDefault();
    if (closeFinalizeInProgress) {
      return;
    }

    closeFinalizeInProgress = true;
    mainWindow.webContents.send(IPC_CHANNELS.window.closeRequested);

    closeFinalizeTimeout = setTimeout(() => {
      void recorderService
        .abortActiveRecording(INTERRUPTED_RECORDING_MESSAGE)
        .then(async (failure) => {
          if (!failure) {
            return;
          }

          const session = await sessionService.requireSession(failure.sessionId);
          if (
            session.capture.sources.microphone.exists ||
            session.capture.sources.system.exists ||
            session.capture.sources.mixed.exists
          ) {
            await sessionService.markRecordingFailed(
              failure.sessionId,
              INTERRUPTED_WITH_AUDIO_MESSAGE
            );
          }
        })
        .catch((error) => console.error('[main] failed to abort active recording on close:', error))
        .finally(() => {
          completeWindowClose(mainWindow);
        });
    }, CLOSE_FINALIZE_TIMEOUT_MS);
  });
};

app.whenReady().then(bootstrap);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});
