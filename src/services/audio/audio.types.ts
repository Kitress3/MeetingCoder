export type RecorderState = 'idle' | 'recording';

export type RecordingSessionHandle = {
  sessionId: string;
  startedAt: string;
};

export type RecordingFailure = {
  sessionId: string;
  message: string;
};
