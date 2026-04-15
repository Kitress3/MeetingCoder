type ActiveMicrophoneCapture = {
  stop: () => Promise<Uint8Array>;
  cancel: () => Promise<void>;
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

const buildConstraints = (deviceId: string | null): MediaStreamConstraints => {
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

export const startMicrophoneCapture = async (
  deviceId: string | null
): Promise<ActiveMicrophoneCapture> => {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Microphone capture is not available in this environment.');
  }

  const stream = await navigator.mediaDevices.getUserMedia(buildConstraints(deviceId));
  const context = new AudioContext();
  const source = context.createMediaStreamSource(stream);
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

      if (samples.length === 0) {
        throw new Error('No microphone audio was captured.');
      }

      return encodeWav(samples, sampleRate);
    },
    cancel: cleanup
  };
};
