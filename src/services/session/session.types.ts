import type { AudioCaptureMode } from '@shared/types/settings';
import type { SettingsService } from '@services/settings/settings.service';

export type SessionSeedInput = {
  audioCaptureMode: AudioCaptureMode;
  microphoneDeviceId: string | null;
  systemAudioDeviceId: string | null;
};

export type SessionServiceOptions = {
  settingsService: SettingsService;
};
