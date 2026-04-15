import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  DEFAULT_AUDIO_CAPTURE_MODE,
  FIXED_LOCAL_WHISPER_MODEL,
  type AppLanguage,
  type AppSettings,
  type SettingsUpdatePayload,
  type TranscriptLanguage
} from '@shared/types/settings';
import { ensureDir, readJsonFile, writeJsonFile } from '@utils/file';

export const createDefaultSettings = (): AppSettings => ({
  outputDir: join(homedir(), 'MeetingCoder'),
  audioCaptureMode: DEFAULT_AUDIO_CAPTURE_MODE,
  microphoneDeviceId: null,
  systemAudioDeviceId: null,
  appLanguage: 'en-US',
  transcriptLanguage: 'auto',
  autoGenerateTranscript: true,
  autoGenerateSummary: false,
  transcriptProviderMode: 'custom',
  transcriptProvider: 'local-whisper',
  transcriptModel: FIXED_LOCAL_WHISPER_MODEL,
  summaryProviderMode: 'custom',
  summaryProvider: 'ollama',
  summaryModel: 'qwen3.5:9b',
  summaryStyle: 'developer_spec'
});

const LOCAL_PROVIDER = 'local-whisper';
const OPENAI_PROVIDER = 'openai';
const OLLAMA_PROVIDER = 'ollama';
const MOCK_SUMMARIZER_PROVIDER = 'mock-summarizer';
const supportedOpenAiTranscriptModels = [
  'whisper-1',
  'gpt-4o-mini-transcribe',
  'gpt-4o-transcribe'
] as const;
const supportedOllamaSummaryModels = ['qwen3.5:9b', 'qwen3.5:4b', 'llama3.1:8b'] as const;
const supportedMockSummaryModels = ['mock-summarizer-v1'] as const;

export class SettingsService {
  private readonly settingsDir = join(homedir(), '.meeting-coder');
  private readonly settingsPath = join(this.settingsDir, 'settings.json');

  async get(): Promise<AppSettings> {
    await ensureDir(this.settingsDir);
    const settings = await readJsonFile<(Partial<AppSettings> & { language?: string }) | null>(
      this.settingsPath,
      null
    );

    if (settings) {
      const normalized = this.normalizeSettings(settings);
      await ensureDir(normalized.outputDir);
      if (JSON.stringify(normalized) !== JSON.stringify(settings)) {
        await writeJsonFile(this.settingsPath, normalized);
      }
      return normalized;
    }

    const initial = createDefaultSettings();
    await ensureDir(initial.outputDir);
    await writeJsonFile(this.settingsPath, initial);
    return initial;
  }

  async update(payload: SettingsUpdatePayload): Promise<AppSettings> {
    const current = await this.get();
    const next = this.normalizeSettings({ ...current, ...payload });
    await ensureDir(next.outputDir);
    await writeJsonFile(this.settingsPath, next);
    console.info('[settings] updated', {
      audioCaptureMode: next.audioCaptureMode,
      microphoneDeviceId: next.microphoneDeviceId,
      systemAudioDeviceId: next.systemAudioDeviceId
    });
    return next;
  }

  private normalizeSettings(settings: Partial<AppSettings> & { language?: string }): AppSettings {
    const defaults = createDefaultSettings();
    const outputDir = settings.outputDir?.trim() || defaults.outputDir;
    const rawTranscriptProvider = settings.transcriptProvider?.trim().toLowerCase();
    const rawTranscriptProviderMode = settings.transcriptProviderMode?.trim().toLowerCase();
    const transcriptProvider =
      rawTranscriptProviderMode === 'openai'
        ? OPENAI_PROVIDER
        : rawTranscriptProviderMode === 'mock' ||
            rawTranscriptProviderMode === 'custom' ||
            rawTranscriptProviderMode === 'local'
          ? LOCAL_PROVIDER
          : rawTranscriptProvider === OPENAI_PROVIDER || rawTranscriptProvider === LOCAL_PROVIDER
            ? rawTranscriptProvider
            : defaults.transcriptProvider;
    const transcriptModel = (settings.transcriptModel?.trim() || '').toLowerCase();
    const rawSummaryProvider = settings.summaryProvider?.trim().toLowerCase();
    const rawSummaryProviderMode = settings.summaryProviderMode?.trim().toLowerCase();
    const summaryProvider =
      rawSummaryProviderMode === 'mock'
        ? MOCK_SUMMARIZER_PROVIDER
        : rawSummaryProvider === MOCK_SUMMARIZER_PROVIDER || rawSummaryProvider === OLLAMA_PROVIDER
          ? rawSummaryProvider
          : defaults.summaryProvider;
    const summaryModel = settings.summaryModel?.trim() || defaults.summaryModel;
    const legacyLanguage = settings.language?.trim();
    const appLanguage = (
      settings.appLanguage?.trim() ||
      (legacyLanguage === 'zh-CN' || legacyLanguage === 'en-US' ? legacyLanguage : defaults.appLanguage)
    ) as AppLanguage;
    const transcriptLanguage = (
      settings.transcriptLanguage?.trim() ||
      (legacyLanguage === 'zh' || legacyLanguage === 'en' ? legacyLanguage : defaults.transcriptLanguage)
    ) as TranscriptLanguage;
    const normalizedAppLanguage: AppLanguage =
      appLanguage === 'zh-CN' || appLanguage === 'en-US' ? appLanguage : defaults.appLanguage;
    const normalizedTranscriptLanguage: TranscriptLanguage =
      transcriptLanguage === 'auto' || transcriptLanguage === 'zh' || transcriptLanguage === 'en'
        ? transcriptLanguage
        : defaults.transcriptLanguage;
    const normalizedTranscriptModel =
      transcriptProvider === OPENAI_PROVIDER
        ? supportedOpenAiTranscriptModels.includes(
            transcriptModel as (typeof supportedOpenAiTranscriptModels)[number]
          )
          ? transcriptModel
          : 'whisper-1'
        : FIXED_LOCAL_WHISPER_MODEL;
    const normalizedSummaryModel =
      summaryProvider === MOCK_SUMMARIZER_PROVIDER
        ? supportedMockSummaryModels.includes(summaryModel as (typeof supportedMockSummaryModels)[number])
          ? summaryModel
          : 'mock-summarizer-v1'
        : supportedOllamaSummaryModels.includes(summaryModel as (typeof supportedOllamaSummaryModels)[number])
          ? summaryModel
          : 'qwen3.5:9b';

    return {
      ...defaults,
      ...settings,
      outputDir,
      audioCaptureMode:
        settings.audioCaptureMode === 'system_audio_only' ||
        settings.audioCaptureMode === 'microphone_and_system_audio'
          ? settings.audioCaptureMode
          : DEFAULT_AUDIO_CAPTURE_MODE,
      appLanguage: normalizedAppLanguage,
      transcriptLanguage: normalizedTranscriptLanguage,
      transcriptProviderMode: transcriptProvider === OPENAI_PROVIDER ? 'openai' : 'custom',
      transcriptProvider,
      transcriptModel: normalizedTranscriptModel,
      summaryProviderMode: summaryProvider === MOCK_SUMMARIZER_PROVIDER ? 'mock' : 'custom',
      summaryProvider,
      summaryModel: normalizedSummaryModel
    };
  }
}
