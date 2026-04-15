export const APP_NAME = 'meeting-coder';
export const SESSION_PROTOCOL_VERSION = 1;

export const SESSION_DIRNAME = 'sessions';
export const SESSION_METADATA_FILENAME = 'metadata.json';
export const RAW_AUDIO_DIRNAME = 'raw_audio';
export const TRANSCRIPT_DIRNAME = 'transcript';
export const SUMMARY_DIRNAME = 'summary';

export const MIC_AUDIO_FILENAME = 'mic.wav';
export const SYSTEM_AUDIO_FILENAME = 'system.wav';
export const MIXED_AUDIO_FILENAME = 'mixed.wav';
export const TRANSCRIPT_RAW_FILENAME = 'transcript_raw.json';
export const TRANSCRIPT_READABLE_FILENAME = 'transcript_readable.md';
export const SUMMARY_FILENAME = 'summary.md';
export const VIBECODING_SPEC_FILENAME = 'vibecoding_spec.md';

export const IPC_CHANNELS = {
  recording: {
    start: 'recording:start',
    stop: 'recording:stop',
    saveMicrophoneAudio: 'recording:saveMicrophoneAudio',
    fail: 'recording:fail',
    interrupt: 'recording:interrupt'
  },
  settings: {
    get: 'settings:get',
    update: 'settings:update',
    listDevices: 'settings:listDevices',
    getLocalTranscriptionPreflight: 'settings:getLocalTranscriptionPreflight'
  },
  sessions: {
    list: 'sessions:list',
    get: 'sessions:get',
    clearAll: 'sessions:clearAll'
  },
  window: {
    close: 'window:close',
    minimize: 'window:minimize',
    openPath: 'window:openPath',
    completeClose: 'window:completeClose',
    closeRequested: 'window:closeRequested'
  },
  summary: {
    generate: 'summary:generate'
  }
} as const;
