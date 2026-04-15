import type { AudioCaptureMode } from '@shared/types/settings';

type CapturedAudioBuffer = {
  wavData: Uint8Array;
  sampleRate: number;
  samples: Float32Array;
  hasSignal: boolean;
};

type ActiveStreamCapture = {
  stop: () => Promise<CapturedAudioBuffer>;
  cancel: () => Promise<void>;
};

export type RecordedAudioPayload = {
  microphoneAudio?: Uint8Array;
  systemAudio?: Uint8Array;
  mixedAudio?: Uint8Array;
};

export type ActiveRecordingCapture = {
  stop: () => Promise<RecordedAudioPayload>;
  cancel: () => Promise<void>;
  hasMicrophone: boolean;
  hasSystemAudio: boolean;
  warnings: string[];
};

type StartRecordingCaptureOptions = {
  mode: AudioCaptureMode;
  microphoneDeviceId: string | null;
};

const mergeChunks = (chunks: Float32Array[]): Float32Array => {
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Float32Array(totalLength);
  let offset = 0;

  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  return merged;
};

const encodeWav = (samples: Float32Array, sampleRate: number): Uint8Array => {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, value: string): void => {
    for (let index = 0; index < value.length; index += 1) {
      view.setUint8(offset + index, value.charCodeAt(index));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, samples[index]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += bytesPerSample;
  }

  return new Uint8Array(buffer);
};

const mixSamples = (first: Float32Array, second: Float32Array): Float32Array => {
  const maxLength = Math.max(first.length, second.length);
  const mixed = new Float32Array(maxLength);

  for (let index = 0; index < maxLength; index += 1) {
    const left = first[index] ?? 0;
    const right = second[index] ?? 0;
    mixed[index] = Math.max(-1, Math.min(1, (left + right) / 2));
  }

  return mixed;
};

const detectSignal = (samples: Float32Array): boolean => {
  if (samples.length === 0) {
    return false;
  }

  let peak = 0;
  let sumSquares = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const amplitude = Math.abs(samples[index]);
    peak = Math.max(peak, amplitude);
    sumSquares += amplitude * amplitude;
  }

  const rms = Math.sqrt(sumSquares / samples.length);
  return peak >= 0.01 || rms >= 0.002;
};

const isWindows = (): boolean => {
  const navigatorWithUserAgentData = navigator as Navigator & {
    userAgentData?: {
      platform?: string;
    };
  };
  const platform =
    navigatorWithUserAgentData.userAgentData?.platform ||
    (navigator.userAgent.includes('Windows') ? 'Windows' : navigator.platform);

  return /win/i.test(platform);
};

const buildMicrophoneConstraints = (deviceId: string | null): MediaStreamConstraints => {
  if (deviceId) {
    return {
      audio: {
        deviceId: { exact: deviceId },
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      },
      video: false
    };
  }

  return {
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
    },
    video: false
  };
};

const createStreamCapture = async (
  stream: MediaStream,
  label: 'microphone' | 'system audio'
): Promise<ActiveStreamCapture> => {
  const audioTracks = stream.getAudioTracks();

  if (audioTracks.length === 0) {
    stream.getTracks().forEach((track) => track.stop());
    throw new Error(`System capture started, but no ${label} track was returned.`);
  }

  const audioStream = new MediaStream(audioTracks);
  const context = new AudioContext();
  const source = context.createMediaStreamSource(audioStream);
  const processor = context.createScriptProcessor(4096, 1, 1);
  const muteGain = context.createGain();

  muteGain.gain.value = 0;

  const chunks: Float32Array[] = [];

  processor.onaudioprocess = (event) => {
    const channelData = event.inputBuffer.getChannelData(0);
    chunks.push(new Float32Array(channelData));
  };

  source.connect(processor);
  processor.connect(muteGain);
  muteGain.connect(context.destination);

  const cleanup = async (): Promise<void> => {
    processor.disconnect();
    source.disconnect();
    muteGain.disconnect();
    stream.getTracks().forEach((track) => track.stop());
    processor.onaudioprocess = null;
    if (context.state !== 'closed') {
      await context.close();
    }
  };

  return {
    stop: async () => {
      const sampleRate = context.sampleRate;
      await cleanup();
      const samples = mergeChunks(chunks);

      return {
        sampleRate,
        samples,
        wavData: encodeWav(samples, sampleRate),
        hasSignal: detectSignal(samples)
      };
    },
    cancel: cleanup
  };
};

const startMicrophoneStreamCapture = async (
  deviceId: string | null
): Promise<ActiveStreamCapture> => {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Microphone capture is not available in this environment.');
  }

  const stream = await navigator.mediaDevices.getUserMedia(buildMicrophoneConstraints(deviceId));
  return createStreamCapture(stream, 'microphone');
};

const startSystemAudioStreamCapture = async (): Promise<ActiveStreamCapture> => {
  if (!isWindows()) {
    throw new Error('System audio capture is currently only supported on Windows.');
  }

  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error('System audio capture is not available in this Electron environment.');
  }

  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      audio: true,
      video: true
    });

    if (stream.getAudioTracks().length === 0) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error(
        'System audio capture started without an audio track. Make sure Windows loopback capture is available.'
      );
    }

    return createStreamCapture(stream, 'system audio');
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      throw new Error('System audio capture permission was denied or the capture request was blocked.');
    }

    const message =
      error instanceof Error ? error.message : 'Unknown system audio capture failure.';
    throw new Error(`System audio capture failed to start. ${message}`);
  }
};

export const startRecordingCapture = async (
  options: StartRecordingCaptureOptions
): Promise<ActiveRecordingCapture> => {
  const wantsMicrophone =
    options.mode === 'microphone_only' || options.mode === 'microphone_and_system_audio';
  const wantsSystemAudio =
    options.mode === 'system_audio_only' || options.mode === 'microphone_and_system_audio';

  let microphoneCapture: ActiveStreamCapture | null = null;
  let systemCapture: ActiveStreamCapture | null = null;
  const warnings: string[] = [];

  if (wantsMicrophone) {
    try {
      microphoneCapture = await startMicrophoneStreamCapture(options.microphoneDeviceId);
    } catch (error) {
      if (options.mode === 'microphone_only') {
        throw error;
      }
      warnings.push(
        error instanceof Error ? error.message : 'Microphone capture failed to start.'
      );
    }
  }

  if (wantsSystemAudio) {
    try {
      systemCapture = await startSystemAudioStreamCapture();
    } catch (error) {
      if (options.mode === 'system_audio_only') {
        throw error;
      }
      warnings.push(
        error instanceof Error ? error.message : 'System audio capture failed to start.'
      );
    }
  }

  if (!microphoneCapture && !systemCapture) {
    throw new Error(
      warnings[0] ?? 'No audio source could be started for the selected capture mode.'
    );
  }

  return {
    hasMicrophone: Boolean(microphoneCapture),
    hasSystemAudio: Boolean(systemCapture),
    warnings,
    stop: async () => {
      const [microphoneResult, systemResult] = await Promise.all([
        microphoneCapture?.stop() ?? Promise.resolve(null),
        systemCapture?.stop() ?? Promise.resolve(null)
      ]);

      const payload: RecordedAudioPayload = {
        microphoneAudio: microphoneResult?.hasSignal ? microphoneResult.wavData : undefined,
        systemAudio: systemResult?.hasSignal ? systemResult.wavData : undefined
      };

      if (
        microphoneResult &&
        systemResult &&
        (microphoneResult.hasSignal || systemResult.hasSignal) &&
        microphoneResult.sampleRate === systemResult.sampleRate
      ) {
        payload.mixedAudio = encodeWav(
          mixSamples(microphoneResult.samples, systemResult.samples),
          microphoneResult.sampleRate
        );
      }

      return payload;
    },
    cancel: async () => {
      await Promise.allSettled([microphoneCapture?.cancel(), systemCapture?.cancel()]);
    }
  };
};
