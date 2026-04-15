import type { IpcMain } from 'electron';
import { IPC_CHANNELS } from '@shared/constants/app.constants';
import type { SessionService } from '@services/session/session.service';
import type { SettingsService } from '@services/settings/settings.service';
import type { SummaryService } from '@services/summary/summary.service';
import type { TranscriptionService } from '@services/transcription/transcription.service';

export const registerSummarizeIpc = (
  ipcMain: IpcMain,
  summaryService: SummaryService,
  sessionService: SessionService,
  transcriptionService: TranscriptionService,
  settingsService: SettingsService
): void => {
  ipcMain.handle(IPC_CHANNELS.summary.generate, async (_event, sessionId: string) => {
    console.info('[summary] generate requested', { sessionId });
    const settings = await settingsService.get();
    let session = await sessionService.requireSession(sessionId);

    if (!session.transcriptText) {
      console.info('[summary] entered processing_transcript', { sessionId });
      await sessionService.updateStatus(sessionId, 'processing_transcript');
      await sessionService.updateProcessing(sessionId, {
        currentStage: 'transcribing_audio'
      });
      const transcriptionStartedAt = Date.now();
      try {
        const transcript = await transcriptionService.generateTranscript(session, settings);
        const transcriptionDurationMs = Date.now() - transcriptionStartedAt;
        await sessionService.updateProcessing(sessionId, {
          currentStage: 'idle',
          transcriptionDurationMs
        });
        session = await sessionService.saveTranscript(sessionId, transcript);
        console.info('[summary] transcription finished', {
          sessionId,
          status: session.status,
          transcriptionDurationMs
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Transcript generation failed unexpectedly.';
        await sessionService.markRecordingFailed(sessionId, message);
        console.error('[summary] transcription failed', { sessionId, message });
        throw new Error(message);
      }
    }

    console.info('[summary] entered processing_summary', { sessionId });
    await sessionService.updateStatus(sessionId, 'processing_summary');
    try {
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
      const summary = {
        provider: prepared.provider,
        model: prepared.model,
        style: settings.summaryStyle,
        summaryMarkdown,
        vibecodingSpecMarkdown
      };
      const updatedSession = await sessionService.saveSummary(sessionId, summary);
      console.info('[summary] summary finished', {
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
      console.error('[summary] summary failed', { sessionId, message });
      throw new Error(message);
    }
  });
};
