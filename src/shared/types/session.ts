import type { AudioCaptureMode } from './settings';

export type SessionStatus =
  | 'idle'
  | 'recording'
  | 'processing_transcript'
  | 'transcript_ready'
  | 'processing_summary'
  | 'completed'
  | 'error';

export type SessionArtifactState = 'pending' | 'ready' | 'missing';

export type SessionCaptureSource = 'microphone' | 'system' | 'mixed';

export type SessionProcessingStage =
  | 'idle'
  | 'transcribing_audio'
  | 'generating_summary'
  | 'generating_spec'
  | 'completed';

export type SessionArtifactFile = {
  kind: 'audio' | 'transcript' | 'summary' | 'spec' | 'metadata';
  label: string;
  relativePath: string;
  absolutePath: string;
  exists: boolean;
  state: SessionArtifactState;
  reserved: boolean;
};

export type SessionMetadata = {
  version: number;
  sessionId: string;
  title: string;
  status: SessionStatus;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
  updatedAt: string;
  outputDir: string;
  sessionDir: string;
  metadataPath: string;
  capture: {
    mode: AudioCaptureMode;
    microphoneDeviceId: string | null;
    systemAudioDeviceId: string | null;
    sources: Record<SessionCaptureSource, SessionArtifactFile>;
  };
  transcript: {
    provider: string;
    model: string;
    rawArtifact: SessionArtifactFile;
    readableArtifact: SessionArtifactFile;
  };
  summary: {
    provider: string;
    model: string;
    style: string;
    summaryArtifact: SessionArtifactFile;
    specArtifact: SessionArtifactFile;
  };
  processing: {
    currentStage: SessionProcessingStage;
    transcriptionDurationMs: number | null;
    summaryDurationMs: number | null;
    specDurationMs: number | null;
    totalProcessingDurationMs: number | null;
  };
  errorMessage: string | null;
};

export type SessionRecord = SessionMetadata & {
  transcriptText: string | null;
  summaryText: string | null;
  vibecodingSpecText: string | null;
};
