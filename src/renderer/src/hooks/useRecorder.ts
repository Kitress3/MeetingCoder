import { useEffect, useRef, useState } from 'react';
import type { SessionRecord } from '@shared/types/session';
import { DEFAULT_AUDIO_CAPTURE_MODE, type AudioCaptureMode, type AudioDeviceMap, type Settings } from '@shared/types/settings';
import type { AppRuntimeStatus } from '../types/ui';
import { getApi, isApiReady } from '../lib/api';
import { startRecordingCapture } from '../lib/audioCapture';

const emptyDevices: AudioDeviceMap = {
  microphones: [],
  systemAudio: []
};

const mapSessionToRuntimeStatus = (session: SessionRecord | null): AppRuntimeStatus => {
  if (!session) {
    return 'idle';
  }

  switch (session.status) {
    case 'recording':
      return 'recording';
    case 'processing_transcript':
      return 'processing_transcript';
    case 'processing_summary':
      return session.processing.currentStage === 'generating_spec'
        ? 'processing_spec'
        : 'processing_summary';
    case 'completed':
      return 'completed';
    case 'error':
      return 'error';
    default:
      return 'idle';
  }
};

export function useRecorder() {
  const [currentSession, setCurrentSession] = useState<SessionRecord | null>(null);
  const [latestSessionNotice, setLatestSessionNotice] = useState<string | null>(null);
  const [devices, setDevices] = useState<AudioDeviceMap>(emptyDevices);
  const [audioCaptureMode, setAudioCaptureMode] = useState<AudioCaptureMode>(
    DEFAULT_AUDIO_CAPTURE_MODE
  );
  const [appStatus, setAppStatus] = useState<AppRuntimeStatus>('idle');
  const [hasActiveCapture, setHasActiveCapture] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const activeCaptureRef = useRef<Awaited<ReturnType<typeof startRecordingCapture>> | null>(null);
  const activeSessionIdRef = useRef<string | null>(null);

  const resetRuntimeCaptureState = (): void => {
    activeCaptureRef.current = null;
    activeSessionIdRef.current = null;
    setHasActiveCapture(false);
  };

  const clearLocalRecordingFlag = (): void => {
    setCurrentSession((session) => {
      if (!session || session.status !== 'recording') {
        return session;
      }

      const updatedAt = new Date().toISOString();
      return {
        ...session,
        status: 'idle',
        endedAt: session.endedAt ?? updatedAt,
        updatedAt,
        errorMessage: null
      };
    });
  };

  const syncFailedRecordingState = (message: string) => {
    setCurrentSession((session) => {
      if (!session || session.status !== 'recording') {
        return session;
      }

      const endedAt = new Date().toISOString();
      return {
        ...session,
        status: 'error',
        endedAt,
        updatedAt: endedAt,
        errorMessage: message
      };
    });
  };

  const hydrateRuntimeSession = (session: SessionRecord | null) => {
    if (!session) {
      setCurrentSession(null);
      setLatestSessionNotice(null);
      setAppStatus('idle');
      return;
    }

    if (
      session.status === 'recording' ||
      session.status === 'processing_transcript' ||
      session.status === 'processing_summary'
    ) {
      setCurrentSession(session);
      setLatestSessionNotice(null);
      setAppStatus(mapSessionToRuntimeStatus(session));
      return;
    }

    setCurrentSession(null);
    setLatestSessionNotice(
      session.status === 'error'
        ? session.errorMessage ?? 'Previous recording ended unexpectedly.'
        : null
    );
    setAppStatus('idle');
  };

  useEffect(() => {
    const api = getApi();

    if (!api) {
      setApiError('Preload API is unavailable. Recorder controls are running in safe fallback mode.');
      setAppStatus('error');
      return;
    }

    setApiError(null);
    setAppStatus('idle');
    void api.settings
      .listDevices()
      .then(setDevices)
      .catch(() => setApiError('Failed to load audio devices.'));
    void api.settings
      .get()
      .then((settings) => {
        setAudioCaptureMode(settings.audioCaptureMode);
      })
      .catch(() => setApiError('Failed to load recorder settings.'));
    void api.sessions
      .list()
      .then((sessions) => {
        const latest = sessions[0] ?? null;
        hydrateRuntimeSession(latest);
      })
      .catch(() => setApiError('Failed to load session list.'));
  }, []);

  useEffect(() => {
    const handleSettingsUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<Settings>;
      if (customEvent.detail?.audioCaptureMode) {
        setAudioCaptureMode(customEvent.detail.audioCaptureMode);
      }
    };

    window.addEventListener('meeting-coder:settings-updated', handleSettingsUpdated);
    return () =>
      window.removeEventListener('meeting-coder:settings-updated', handleSettingsUpdated);
  }, []);

  useEffect(() => {
    const api = getApi();
    const sessionId = currentSession?.sessionId;

    if (!api || !sessionId || !isBusy) {
      return;
    }

    const syncSession = async () => {
      try {
        const nextSession = await api.sessions.get(sessionId);
        setCurrentSession(nextSession);
        setAppStatus((current) =>
          current === 'recording' && hasActiveCapture ? current : mapSessionToRuntimeStatus(nextSession)
        );
      } catch {
        // Keep current UI state if polling fails transiently.
      }
    };

    void syncSession();
    const interval = window.setInterval(() => {
      void syncSession();
    }, 1000);

    return () => window.clearInterval(interval);
  }, [currentSession?.sessionId, hasActiveCapture, isBusy]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      const capture = activeCaptureRef.current;

      if (!capture) {
        return;
      }

      void capture.cancel();
      resetRuntimeCaptureState();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  useEffect(() => {
    const api = getApi();

    if (!api) {
      return;
    }

    return api.window.onCloseRequested(() => {
      const finalizeAndClose = async () => {
        const sessionId = activeSessionIdRef.current;
        const capture = activeCaptureRef.current;

        try {
          if (sessionId && capture) {
            const audioPayload = await capture.stop();
            const interruptedSession = await api.recording.interrupt(audioPayload);
            setCurrentSession(interruptedSession);
          } else if (sessionId) {
            const interruptedSession = await api.recording.interrupt();
            setCurrentSession(interruptedSession);
          }
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : 'Recording was interrupted before microphone audio could be saved.';

          if (sessionId) {
            try {
              const failedSession = await api.recording.fail(message);
              setCurrentSession(failedSession);
            } catch {
              syncFailedRecordingState(message);
            }
          }
        } finally {
          resetRuntimeCaptureState();
          void api.window.completeClose();
        }
      };

      void finalizeAndClose();
    });
  }, []);

  const startRecording = async (): Promise<void> => {
    const api = getApi();

    if (!api) {
      setApiError('Cannot start recording because preload API is unavailable.');
      setAppStatus('error');
      return;
    }

    setIsBusy(true);
    try {
      const settings = await api.settings.get();
      setAudioCaptureMode(settings.audioCaptureMode);
      const capture = await startRecordingCapture({
        mode: settings.audioCaptureMode,
        microphoneDeviceId: settings.microphoneDeviceId
      });
      let session: SessionRecord;

      try {
        session = await api.recording.start();
      } catch (error) {
        await capture.cancel();
        throw error;
      }

      activeCaptureRef.current = capture;
      activeSessionIdRef.current = session.sessionId;
      setHasActiveCapture(true);
      setCurrentSession(session);
      setApiError(capture.warnings[0] ?? null);
      setAppStatus('recording');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Start recording failed.';
      setApiError(message);
      setAppStatus('error');
    } finally {
      setIsBusy(false);
    }
  };

  const stopRecording = async (): Promise<void> => {
    const api = getApi();

    if (!api) {
      setApiError('Cannot stop recording because preload API is unavailable.');
      setAppStatus('error');
      return;
    }

    setIsBusy(true);
    try {
      const capture = activeCaptureRef.current;
      const sessionId = activeSessionIdRef.current;

      if (!capture || !sessionId) {
        resetRuntimeCaptureState();
        clearLocalRecordingFlag();
        setApiError('Recorder state was reset because no active microphone capture was available.');
        setAppStatus('idle');
        return;
      }

      setAppStatus('processing_transcript');
      const audioPayload = await capture.stop();
      const canSaveMicrophoneAudio = typeof api.recording.saveMicrophoneAudio === 'function';

      const session = canSaveMicrophoneAudio
        ? await (async () => {
            if (audioPayload.microphoneAudio) {
              await api.recording.saveMicrophoneAudio?.(sessionId, audioPayload.microphoneAudio);
            }
            return api.recording.stop(audioPayload);
          })()
        : await api.recording.stop(audioPayload);

      setCurrentSession(session);
      setApiError(null);
      setAppStatus(mapSessionToRuntimeStatus(session));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Stop recording failed.';
      if (activeSessionIdRef.current) {
        try {
          const failedSession = await api.recording.fail(message);
          setCurrentSession(failedSession);
        } catch {
          syncFailedRecordingState(message);
        }
      } else {
        syncFailedRecordingState(message);
      }
      setApiError(message);
      setAppStatus('error');
    } finally {
      resetRuntimeCaptureState();
      setIsBusy(false);
    }
  };

  const generateSummary = async (sessionId: string): Promise<void> => {
    const api = getApi();

    if (!api) {
      setApiError('Cannot generate summary because preload API is unavailable.');
      setAppStatus('error');
      return;
    }

    setIsBusy(true);
    setAppStatus('processing_summary');
    try {
      const session = await api.summary.generate(sessionId);
      setCurrentSession(session);
      setApiError(null);
      setAppStatus(mapSessionToRuntimeStatus(session));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Summary generation failed unexpectedly.';
      try {
        const failedSession = await api.sessions.get(sessionId);
        setCurrentSession(failedSession);
      } catch {
        // Keep the current session if we cannot refresh it after a failed summary request.
      }
      setApiError(message);
      setAppStatus('error');
    } finally {
      setIsBusy(false);
    }
  };

  return {
    apiReady: isApiReady(),
    apiError,
    appStatus,
    currentSession,
    devices,
    audioCaptureMode,
    isBusy,
    isRecording: hasActiveCapture && appStatus === 'recording',
    latestSessionNotice,
    startRecording,
    stopRecording,
    generateSummary
  };
}

export type UseRecorderResult = ReturnType<typeof useRecorder>;
