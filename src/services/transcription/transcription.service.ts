import type { SessionRecord } from '@shared/types/session';
import { FIXED_LOCAL_WHISPER_MODEL, type Settings } from '@shared/types/settings';
import { transcribeWithLocalWhisper } from './local-whisper.transcriber';
import { transcribeWithOpenAi } from './openai.transcriber';
import { TranscriptPostProcessService } from './transcript-postprocess.service';
import type { TranscriptResult } from './transcription.types';

const supportedOpenAiModels = ['whisper-1', 'gpt-4o-mini-transcribe', 'gpt-4o-transcribe'] as const;
const estimateDurationSeconds = (session: SessionRecord): number | null => {
  const startedAt = session.startedAt ? new Date(session.startedAt).getTime() : NaN;
  const endedAt = session.endedAt ? new Date(session.endedAt).getTime() : NaN;

  if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt) || endedAt <= startedAt) {
    return null;
  }

  return Number((endedAt - startedAt) / 1000);
};

const toDurationMinutes = (durationSeconds: number | null): number => {
  if (!durationSeconds || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return 1;
  }

  return Math.max(1, Math.round(durationSeconds / 60));
};

const formatSegmentTimestamp = (seconds: number | null): string => {
  if (seconds === null || !Number.isFinite(seconds)) {
    return '--:--';
  }

  const totalSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const remainingSeconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
};

export class TranscriptionService {
  private readonly postProcessService = new TranscriptPostProcessService();

  private resolveTranscriptAudioSource(session: SessionRecord) {
    if (session.capture.sources.mixed.exists) {
      return session.capture.sources.mixed;
    }

    if (session.capture.sources.microphone.exists) {
      return session.capture.sources.microphone;
    }

    if (session.capture.sources.system.exists) {
      return session.capture.sources.system;
    }

    throw new Error(
      `Transcript audio source is missing. Expected one of ${session.capture.sources.microphone.relativePath}, ${session.capture.sources.system.relativePath}, or ${session.capture.sources.mixed.relativePath}.`
    );
  }

  async generateTranscript(session: SessionRecord, settings?: Settings): Promise<TranscriptResult> {
    const configuredProvider = settings?.transcriptProvider?.trim().toLowerCase();
    const configuredProviderMode = settings?.transcriptProviderMode?.trim().toLowerCase();
    const provider =
      configuredProviderMode === 'openai'
        ? 'openai'
        : configuredProviderMode === 'mock' || configuredProviderMode === 'custom'
          ? 'local-whisper'
          : configuredProvider === 'openai' || configuredProvider === 'local-whisper'
            ? configuredProvider
        : 'local-whisper';
    const configuredModel = settings?.transcriptModel?.trim().toLowerCase() ?? '';
    const model =
      provider === 'openai'
        ? supportedOpenAiModels.includes(
            configuredModel as (typeof supportedOpenAiModels)[number]
          )
          ? configuredModel
          : 'whisper-1'
        : FIXED_LOCAL_WHISPER_MODEL;
    const transcriptLanguage = settings?.transcriptLanguage ?? 'auto';
    const language = transcriptLanguage === 'auto' ? null : transcriptLanguage;
    console.info('[transcription] provider selection', {
      sessionId: session.sessionId,
      transcriptProviderMode: settings?.transcriptProviderMode ?? null,
      transcriptProvider: settings?.transcriptProvider ?? null,
      transcriptModel: settings?.transcriptModel ?? null,
      resolvedProvider: provider,
      resolvedModel: model,
      transcriptLanguage
    });
    const audioSource = this.resolveTranscriptAudioSource(session);
    console.info('[transcription] audio source selected', {
      sessionId: session.sessionId,
      audioPath: audioSource.absolutePath,
      relativePath: audioSource.relativePath
    });
    const response =
      provider === 'openai'
        ? await (async () => {
            const apiKey = process.env.OPENAI_API_KEY?.trim();

            if (!apiKey) {
              throw new Error(
                'OPENAI_API_KEY is missing. Switch transcript provider to local-whisper or configure the key.'
              );
            }

            return transcribeWithOpenAi(session, apiKey, model, language, audioSource.absolutePath);
          })()
        : await transcribeWithLocalWhisper(session, model, language, audioSource.absolutePath);
    const segments = (response.segments ?? []).map((segment, index) => ({
      id: String(segment.id ?? index + 1),
      startSeconds: typeof segment.start === 'number' ? segment.start : null,
      endSeconds: typeof segment.end === 'number' ? segment.end : null,
      text: segment.text?.trim() || '',
      speaker: null
    }));
    const transcriptText = response.text?.trim();
    const durationSeconds =
      typeof response.duration === 'number' ? response.duration : estimateDurationSeconds(session);
    const durationMinutes = toDurationMinutes(durationSeconds);
    const bodyText = transcriptText || segments.map((segment) => segment.text).filter(Boolean).join('\n');

    if (!bodyText) {
      throw new Error('Transcription completed but returned no transcript text.');
    }

    const postProcessed = await this.postProcessService.process({
      text: bodyText,
      segments
    });
    const readableTranscriptBody = postProcessed.rawText;

    return {
      provider,
      model,
      raw: {
        provider,
        model,
        text: postProcessed.cleanedText,
        rawText: postProcessed.rawText,
        cleanedText: postProcessed.cleanedText,
        language: response.language || transcriptLanguage,
        generatedAt: new Date().toISOString(),
        sessionId: session.sessionId,
        title: session.title,
        audioPath: audioSource.relativePath,
        durationSeconds,
        durationMinutes,
        segments: postProcessed.cleanedSegments,
        rawSegments: postProcessed.rawSegments,
        cleanedSegments: postProcessed.cleanedSegments,
        postProcess: {
          correctionsPath: postProcessed.correctionsPath,
          appliedCorrections: postProcessed.appliedCorrections
        }
      },
      readableText: [
        `# Transcript for ${session.title}`,
        '',
        `- Session ID: ${session.sessionId}`,
        `- Language: ${response.language || transcriptLanguage}`,
        `- Provider: ${provider}`,
        `- Model: ${model}`,
        `- Audio Source: ${audioSource.relativePath}`,
        `- Duration: ~${durationMinutes} minute(s)`,
        `- Corrections File: ${postProcessed.correctionsPath}`,
        '',
        '## Transcript',
        readableTranscriptBody,
        '',
        ...(postProcessed.rawSegments.length > 0
          ? [
              '## Segments',
              ...postProcessed.rawSegments.map(
                (segment) =>
                  `- [${formatSegmentTimestamp(segment.startSeconds)} - ${formatSegmentTimestamp(segment.endSeconds)}] ${segment.text}`
              )
            ]
          : [])
      ].join('\n')
    };
  }
}
