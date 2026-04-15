export type SummaryStyle = 'developer_spec' | 'brief' | 'detailed';
export type ProviderMode = 'mock' | 'openai' | 'custom';
export type DeviceKind = 'microphone' | 'system_audio';
export type AppLanguage = 'zh-CN' | 'en-US';
export type TranscriptLanguage = 'auto' | 'zh' | 'en';
export type AudioCaptureMode =
  | 'microphone_only'
  | 'system_audio_only'
  | 'microphone_and_system_audio';

export const DEFAULT_AUDIO_CAPTURE_MODE: AudioCaptureMode = 'microphone_and_system_audio';

export type DeviceInfo = {
  id: string;
  label: string;
  kind: DeviceKind;
  isDefault: boolean;
  isAvailable: boolean;
};

export type AudioDeviceMap = {
  microphones: DeviceInfo[];
  systemAudio: DeviceInfo[];
};

export type LocalTranscriptionPreflight = {
  python: {
    status: 'available' | 'missing';
    command: string | null;
    source: 'env' | 'python' | 'py-3' | 'py' | null;
  };
  fasterWhisper: {
    status: 'available' | 'missing';
    detail: string | null;
  };
  localTranscriptionReady: boolean;
  message: string;
};

export type AppSettings = {
  outputDir: string;
  audioCaptureMode: AudioCaptureMode;
  microphoneDeviceId: string | null;
  systemAudioDeviceId: string | null;
  appLanguage: AppLanguage;
  transcriptLanguage: TranscriptLanguage;
  autoGenerateTranscript: boolean;
  autoGenerateSummary: boolean;
  transcriptProviderMode: ProviderMode;
  transcriptProvider: string;
  transcriptModel: string;
  summaryProviderMode: ProviderMode;
  summaryProvider: string;
  summaryModel: string;
  summaryStyle: SummaryStyle;
};

export const FIXED_LOCAL_WHISPER_MODEL = 'medium';

export type Settings = AppSettings;
export type SettingsUpdatePayload = Partial<AppSettings>;
export type SettingsUpdateInput = SettingsUpdatePayload;
export type AudioDevice = DeviceInfo;
