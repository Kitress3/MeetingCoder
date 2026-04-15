import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_AUDIO_CAPTURE_MODE,
  type AppLanguage,
  type AudioDeviceMap,
  type DeviceInfo,
  type LocalTranscriptionPreflight,
  type Settings,
  type SettingsUpdateInput
} from '@shared/types/settings';
import { getApi, isApiReady } from '../lib/api';
import { useAppStore } from '../store/appStore';

const defaultSettings: Settings = {
  outputDir: 'C:\\MeetingCoder',
  audioCaptureMode: DEFAULT_AUDIO_CAPTURE_MODE,
  microphoneDeviceId: null,
  systemAudioDeviceId: null,
  appLanguage: 'en-US',
  transcriptLanguage: 'auto',
  autoGenerateTranscript: true,
  autoGenerateSummary: false,
  transcriptProviderMode: 'custom',
  transcriptProvider: 'local-whisper',
  transcriptModel: 'medium',
  summaryProviderMode: 'custom',
  summaryProvider: 'ollama',
  summaryModel: 'qwen3.5:9b',
  summaryStyle: 'developer_spec'
};

const defaultDevices: AudioDeviceMap = {
  microphones: [],
  systemAudio: []
};

const defaultPreflight: LocalTranscriptionPreflight = {
  python: {
    status: 'missing',
    command: null,
    source: null
  },
  fasterWhisper: {
    status: 'missing',
    detail: null
  },
  localTranscriptionReady: false,
  message: 'Local transcription environment has not been checked yet.'
};

const withUnavailableSelection = (
  devices: DeviceInfo[],
  selectedId: string | null,
  kind: DeviceInfo['kind']
): DeviceInfo[] => {
  if (!selectedId || devices.some((device) => device.id === selectedId)) {
    return devices;
  }

  return [
    ...devices,
    {
      id: selectedId,
      label: `${selectedId} (unavailable)`,
      kind,
      isDefault: false,
      isAvailable: false
    }
  ];
};

export function useSettings() {
  const setAppLanguage = useAppStore((state) => state.setAppLanguage);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [devices, setDevices] = useState<AudioDeviceMap>(defaultDevices);
  const [localTranscriptionPreflight, setLocalTranscriptionPreflight] =
    useState<LocalTranscriptionPreflight>(defaultPreflight);
  const [isSaving, setIsSaving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    const api = getApi();

    if (!api) {
      setApiError('Preload API is unavailable. Settings are showing safe defaults.');
      setSaveMessage(null);
      return;
    }

    void api.settings
      .get()
      .then((next) => {
        setSettings(next);
        setAppLanguage(next.appLanguage);
        setApiError(null);
      })
      .catch(() => setApiError('Failed to load settings.'));
    void api.settings
      .listDevices()
      .then(setDevices)
      .catch(() => setApiError('Failed to load devices.'));
    void api.settings
      .getLocalTranscriptionPreflight()
      .then(setLocalTranscriptionPreflight)
      .catch(() => setApiError('Failed to check local transcription environment.'));
  }, []);

  const updateSettings = async (payload: SettingsUpdateInput): Promise<void> => {
    const api = getApi();

    if (!api) {
      setApiError('Cannot save settings because preload API is unavailable.');
      setSaveMessage(null);
      return;
    }

    setIsSaving(true);
    try {
      const next = await api.settings.update(payload);
      setSettings(next);
      setAppLanguage(next.appLanguage as AppLanguage);
      window.dispatchEvent(
        new CustomEvent('meeting-coder:settings-updated', {
          detail: next
        })
      );
      setApiError(null);
      setSaveMessage('Settings saved successfully.');
    } catch {
      setApiError('Failed to save settings.');
      setSaveMessage(null);
    } finally {
      setIsSaving(false);
    }
  };

  const resolvedDevices = useMemo<AudioDeviceMap>(
    () => ({
      microphones: withUnavailableSelection(
        devices.microphones,
        settings.microphoneDeviceId,
        'microphone'
      ),
      systemAudio: withUnavailableSelection(
        devices.systemAudio,
        settings.systemAudioDeviceId,
        'system_audio'
      )
    }),
    [devices, settings.microphoneDeviceId, settings.systemAudioDeviceId]
  );

  return {
    apiReady: isApiReady(),
    apiError,
    saveMessage,
    settings,
    devices: resolvedDevices,
    localTranscriptionPreflight,
    isSaving,
    updateSettings
  };
}
