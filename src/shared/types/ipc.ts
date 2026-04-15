import type { SessionRecord } from './session';
import type {
  AudioDeviceMap,
  LocalTranscriptionPreflight,
  Settings,
  SettingsUpdateInput
} from './settings';

export type RecordingAudioPayload = {
  microphoneAudio?: Uint8Array;
  systemAudio?: Uint8Array;
  mixedAudio?: Uint8Array;
};

export type RecordingApi = {
  start: () => Promise<SessionRecord>;
  saveMicrophoneAudio?: (sessionId: string, audioData: Uint8Array) => Promise<void>;
  stop: (audioData?: RecordingAudioPayload) => Promise<SessionRecord>;
  fail: (message: string) => Promise<SessionRecord>;
  interrupt: (audioData?: RecordingAudioPayload) => Promise<SessionRecord>;
};

export type SettingsApi = {
  get: () => Promise<Settings>;
  update: (payload: SettingsUpdateInput) => Promise<Settings>;
  listDevices: () => Promise<AudioDeviceMap>;
  getLocalTranscriptionPreflight: () => Promise<LocalTranscriptionPreflight>;
};

export type SessionsApi = {
  list: () => Promise<SessionRecord[]>;
  get: (sessionId: string) => Promise<SessionRecord>;
  clearAll: () => Promise<{ deletedCount: number }>;
};

export type SummaryApi = {
  generate: (sessionId: string) => Promise<SessionRecord>;
};

export type WindowApi = {
  close: () => Promise<void>;
  minimize: () => Promise<void>;
  openPath: (path: string) => Promise<{ ok: boolean; error: string | null }>;
  completeClose: () => Promise<void>;
  onCloseRequested: (callback: () => void) => () => void;
};

export type MeetingCoderApi = {
  recording: RecordingApi;
  settings: SettingsApi;
  sessions: SessionsApi;
  window: WindowApi;
  summary: SummaryApi;
};
