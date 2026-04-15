import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '@shared/constants/app.constants';
import type { MeetingCoderApi } from '@shared/types/ipc';
import type {
  AudioDeviceMap,
  DeviceInfo,
  SettingsUpdateInput
} from '@shared/types/settings';
import type { RecordingAudioPayload } from '@shared/types/ipc';

console.log('[preload] preload script executing');

const buildMicrophoneDevices = async (): Promise<DeviceInfo[]> => {
  if (!navigator.mediaDevices?.enumerateDevices) {
    return [];
  }

  const devices = await navigator.mediaDevices.enumerateDevices();
  const microphones = devices.filter((device) => device.kind === 'audioinput');

  return microphones.map((device, index) => ({
    id: device.deviceId,
    label: device.label || `Microphone ${index + 1}`,
    kind: 'microphone',
    isDefault: device.deviceId === 'default',
    isAvailable: true
  }));
};

const listDevices = async (): Promise<AudioDeviceMap> => {
  const placeholderDevices = await ipcRenderer.invoke(IPC_CHANNELS.settings.listDevices);

  try {
    const microphones = await buildMicrophoneDevices();
    return {
      microphones,
      systemAudio: placeholderDevices.systemAudio
    };
  } catch {
    return placeholderDevices;
  }
};

const api: MeetingCoderApi = {
  recording: {
    start: () => ipcRenderer.invoke(IPC_CHANNELS.recording.start),
    saveMicrophoneAudio: (sessionId: string, audioData: Uint8Array) =>
      ipcRenderer.invoke(IPC_CHANNELS.recording.saveMicrophoneAudio, sessionId, audioData),
    stop: (audioData?: RecordingAudioPayload) =>
      ipcRenderer.invoke(IPC_CHANNELS.recording.stop, audioData),
    fail: (message: string) => ipcRenderer.invoke(IPC_CHANNELS.recording.fail, message),
    interrupt: (audioData?: RecordingAudioPayload) =>
      ipcRenderer.invoke(IPC_CHANNELS.recording.interrupt, audioData)
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.settings.get),
    update: (payload: SettingsUpdateInput) =>
      ipcRenderer.invoke(IPC_CHANNELS.settings.update, payload),
    listDevices,
    getLocalTranscriptionPreflight: () =>
      ipcRenderer.invoke(IPC_CHANNELS.settings.getLocalTranscriptionPreflight)
  },
  sessions: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.sessions.list),
    get: (sessionId: string) => ipcRenderer.invoke(IPC_CHANNELS.sessions.get, sessionId),
    clearAll: () => ipcRenderer.invoke(IPC_CHANNELS.sessions.clearAll)
  },
  window: {
    close: () => ipcRenderer.invoke(IPC_CHANNELS.window.close),
    minimize: () => ipcRenderer.invoke(IPC_CHANNELS.window.minimize),
    openPath: (path: string) => ipcRenderer.invoke(IPC_CHANNELS.window.openPath, path),
    completeClose: () => ipcRenderer.invoke(IPC_CHANNELS.window.completeClose),
    onCloseRequested: (callback: () => void) => {
      const listener = () => callback();
      ipcRenderer.on(IPC_CHANNELS.window.closeRequested, listener);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.window.closeRequested, listener);
    }
  },
  summary: {
    generate: (sessionId: string) => ipcRenderer.invoke(IPC_CHANNELS.summary.generate, sessionId)
  }
};

const bridgeStatus = {
  loaded: true,
  namespaces: Object.keys(api),
  loadedAt: new Date().toISOString()
};

contextBridge.exposeInMainWorld('api', api);
contextBridge.exposeInMainWorld('__bridgeStatus', bridgeStatus);
console.log('[preload] contextBridge exposed api');
