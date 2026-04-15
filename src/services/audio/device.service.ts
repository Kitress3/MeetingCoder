import type { AudioDeviceMap } from '@shared/types/settings';

export class DeviceService {
  async listDevices(): Promise<AudioDeviceMap> {
    const systemAudio =
      process.platform === 'win32'
        ? [
            {
              id: 'windows-system-loopback',
              label: 'Default system output (Windows loopback)',
              kind: 'system_audio' as const,
              isDefault: true,
              isAvailable: true
            }
          ]
        : [
            {
              id: 'system-audio-unsupported',
              label: 'System audio capture is only supported on Windows',
              kind: 'system_audio' as const,
              isDefault: true,
              isAvailable: false
            }
          ];

    return {
      microphones: [],
      systemAudio
    };
  }
}
