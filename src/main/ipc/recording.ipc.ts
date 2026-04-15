import type { IpcMain } from 'electron';
import { IPC_CHANNELS } from '@shared/constants/app.constants';
import type { SessionRecord } from '@shared/types/session';
import type { Settings } from '@shared/types/settings';
import type { RecordingAudioPayload } from '@shared/types/ipc';
import type { DeviceService } from '@services/audio/device.service';
import type { RecorderService } from '@services/audio/recorder.service';
import type { SessionService } from '@services/session/session.service';
import type { SettingsService } from '@services/settings/settings.service';
import type { SummaryService } from '@services/summary/summary.service';
import type { TranscriptionService } from '@services/transcription/transcription.service';

type RecordingDependencies = {
  recorderService: RecorderService;
  deviceService: DeviceService;
  sessionService: SessionService;
  settingsService: SettingsService;
  transcriptionService: TranscriptionService;
  summaryService: SummaryService;
};

const finalizeTranscript = async (
  sessionService: SessionService,
  transcriptionService: TranscriptionService,
  settings: Settings,
  sessionId: string
): Promise<SessionRecord> => {
  const session = await sessionService.requireSession(sessionId);
  console.info('[recording] entered processing_transcript', { sessionId });
  await sessionService.updateStatus(sessionId, 'processing_transcript');
  await sessionService.updateProcessing(sessionId, {
    currentStage: 'transcribing_audio'
  });
  const transcriptionStartedAt = Date.now();
  try {
    console.info('[recording] finalize transcript', {
      sessionId,
      transcriptProviderMode: settings.transcriptProviderMode,
      transcriptProvider: settings.transcriptProvider,
      transcriptModel: settings.transcriptModel,
      autoGenerateTranscript: settings.autoGenerateTranscript
    });
    const transcript = await transcriptionService.generateTranscript(session, settings);
    const transcriptionDurationMs = Date.now() - transcriptionStartedAt;
    await sessionService.updateProcessing(sessionId, {
      currentStage: 'idle',
      transcriptionDurationMs
    });
    const updatedSession = await sessionService.saveTranscript(sessionId, transcript);
    console.info('[recording] transcription finished', {
      sessionId,
      status: updatedSession.status,
      transcriptionDurationMs
    });
    return updatedSession;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Transcript generation failed unexpectedly.';
    await sessionService.markRecordingFailed(sessionId, message);
    console.error('[recording] transcription failed', { sessionId, message });
    throw new Error(message);
  }
};

const maybeGenerateSummary = async (
  sessionService: SessionService,
  summaryService: SummaryService,
  settings: Settings,
  sessionId: string
): Promise<SessionRecord> => {
  if (!settings.autoGenerateSummary) {
    console.info('[recording] summary skipped', { sessionId, autoGenerateSummary: false });
    return sessionService.requireSession(sessionId);
  }

  console.info('[recording] entered processing_summary', { sessionId });
  await sessionService.updateStatus(sessionId, 'processing_summary');
  try {
    const session = await sessionService.requireSession(sessionId);
    const totalStartedAt = Date.now();
    const prepared = await summaryService.prepare(session, settings);
    await sessionService.updateProcessing(sessionId, {
      currentStage: 'generating_summary'
    });
    const summaryStartedAt = Date.now();
    const summaryMarkdown = await summaryService.generateSummaryMarkdown(session, settings, prepared);
    const summaryDurationMs = Date.now() - summaryStartedAt;
    await sessionService.updateProcessing(sessionId, {
      currentStage: 'generating_spec',
      summaryDurationMs
    });
    const specStartedAt = Date.now();
    const vibecodingSpecMarkdown = await summaryService.generateSpecMarkdown(
      session,
      settings,
      prepared
    );
    const specDurationMs = Date.now() - specStartedAt;
    const totalProcessingDurationMs = Date.now() - totalStartedAt;
    await sessionService.updateProcessing(sessionId, {
      currentStage: 'completed',
      summaryDurationMs,
      specDurationMs,
      totalProcessingDurationMs
    });
    const summaryResult = {
      provider: prepared.provider,
      model: prepared.model,
      style: settings.summaryStyle,
      summaryMarkdown,
      vibecodingSpecMarkdown
    };
    const updatedSession = await sessionService.saveSummary(sessionId, summaryResult);
    console.info('[recording] summary finished', {
      sessionId,
      status: updatedSession.status,
      summaryDurationMs,
      specDurationMs,
      totalProcessingDurationMs
    });
    return updatedSession;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Summary generation failed unexpectedly.';
    await sessionService.markRecordingFailed(sessionId, message);
    console.error('[recording] summary failed', { sessionId, message });
    throw new Error(message);
  }
};

export const registerRecordingIpc = (
  ipcMain: IpcMain,
  dependencies: RecordingDependencies
): void => {
  const {
    recorderService,
    deviceService,
    sessionService,
    settingsService,
    transcriptionService,
    summaryService
  } = dependencies;

  ipcMain.handle(IPC_CHANNELS.recording.start, async () => {
    const settings = await settingsService.get();
    const devices = await deviceService.listDevices();
    console.info('[recording] start requested', {
      audioCaptureMode: settings.audioCaptureMode,
      microphoneDeviceId: settings.microphoneDeviceId ?? devices.microphones[0]?.id ?? null,
      systemAudioDeviceId: settings.systemAudioDeviceId ?? devices.systemAudio[0]?.id ?? null
    });

    const session = await sessionService.createSession({
      audioCaptureMode: settings.audioCaptureMode,
      microphoneDeviceId: settings.microphoneDeviceId ?? devices.microphones[0]?.id ?? null,
      systemAudioDeviceId: settings.systemAudioDeviceId ?? devices.systemAudio[0]?.id ?? null
    });

    await recorderService.start(session.sessionId);
    return sessionService.requireSession(session.sessionId);
  });

  ipcMain.handle(
    IPC_CHANNELS.recording.saveMicrophoneAudio,
    async (_event, sessionId: string, audioData: Uint8Array) => {
      await sessionService.saveMicrophoneAudio(sessionId, audioData);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.recording.stop,
    async (_event, audioPayload?: RecordingAudioPayload) => {
    const activeSessionId = recorderService.getActiveSessionId();

    if (!activeSessionId) {
      throw new Error('No active recording session.');
    }

    console.info('[recording] stop requested', {
      sessionId: activeSessionId,
      hasMicrophoneAudio: Boolean(audioPayload?.microphoneAudio && audioPayload.microphoneAudio.length > 0),
      hasSystemAudio: Boolean(audioPayload?.systemAudio && audioPayload.systemAudio.length > 0),
      hasMixedAudio: Boolean(audioPayload?.mixedAudio && audioPayload.mixedAudio.length > 0)
    });

    if (audioPayload?.microphoneAudio && audioPayload.microphoneAudio.length > 0) {
      await sessionService.saveMicrophoneAudio(activeSessionId, audioPayload.microphoneAudio);
      console.info('[recording] microphone audio saved', { sessionId: activeSessionId });
    }

    if (audioPayload?.systemAudio && audioPayload.systemAudio.length > 0) {
      await sessionService.saveSystemAudio(activeSessionId, audioPayload.systemAudio);
      console.info('[recording] system audio saved', { sessionId: activeSessionId });
    }

    if (audioPayload?.mixedAudio && audioPayload.mixedAudio.length > 0) {
      await sessionService.saveMixedAudio(activeSessionId, audioPayload.mixedAudio);
      console.info('[recording] mixed audio saved', { sessionId: activeSessionId });
    }

    await recorderService.stop();
    console.info('[recording] recorder stopped', { sessionId: activeSessionId });

    const settings = await settingsService.get();
    const transcriptSession = settings.autoGenerateTranscript
      ? await finalizeTranscript(sessionService, transcriptionService, settings, activeSessionId)
      : await sessionService.updateStatus(activeSessionId, 'idle');

    const finalSession = await maybeGenerateSummary(
      sessionService,
      summaryService,
      settings,
      transcriptSession.sessionId
    );
    console.info('[recording] stop completed', {
      sessionId: finalSession.sessionId,
      status: finalSession.status
    });
    return finalSession;
    }
  );

  ipcMain.handle(IPC_CHANNELS.recording.fail, async (_event, message: string) => {
    const activeSessionId = recorderService.getActiveSessionId();

    if (!activeSessionId) {
      throw new Error('No active recording session.');
    }

    await recorderService.fail(message);
    return sessionService.requireSession(activeSessionId);
  });

  ipcMain.handle(
    IPC_CHANNELS.recording.interrupt,
    async (_event, audioPayload?: RecordingAudioPayload) => {
    const activeSessionId = recorderService.getActiveSessionId();

    if (!activeSessionId) {
      throw new Error('No active recording session.');
    }

    let message =
      'Recording was interrupted because the application was closed before Stop Recording completed.';

    if (audioPayload?.microphoneAudio && audioPayload.microphoneAudio.length > 0) {
      await sessionService.saveMicrophoneAudio(activeSessionId, audioPayload.microphoneAudio);
      message =
        'Recording was interrupted because the application was closed, but partial microphone audio was saved.';
    }

    if (audioPayload?.systemAudio && audioPayload.systemAudio.length > 0) {
      await sessionService.saveSystemAudio(activeSessionId, audioPayload.systemAudio);
      message =
        'Recording was interrupted because the application was closed, but partial audio sources were saved.';
    }

    if (audioPayload?.mixedAudio && audioPayload.mixedAudio.length > 0) {
      await sessionService.saveMixedAudio(activeSessionId, audioPayload.mixedAudio);
    }

    await recorderService.fail(message);
    return sessionService.requireSession(activeSessionId);
    }
  );
};
