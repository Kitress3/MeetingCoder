import type { SessionService } from '@services/session/session.service';
import type { RecorderState, RecordingFailure, RecordingSessionHandle } from './audio.types';

export class RecorderService {
  private state: RecorderState = 'idle';
  private activeHandle: RecordingSessionHandle | null = null;

  constructor(private readonly sessionService: SessionService) {}

  async start(sessionId: string): Promise<RecordingSessionHandle> {
    if (this.state === 'recording') {
      throw new Error('Recording is already active.');
    }

    this.activeHandle = {
      sessionId,
      startedAt: new Date().toISOString()
    };
    this.state = 'recording';

    await this.sessionService.attachPlaceholderAudio(sessionId);
    await this.sessionService.markRecordingStarted(sessionId, this.activeHandle.startedAt);

    return this.activeHandle;
  }

  async stop(): Promise<void> {
    if (this.state !== 'recording' || !this.activeHandle) {
      throw new Error('Recording is not active.');
    }

    await this.sessionService.markRecordingStopped(this.activeHandle.sessionId);

    this.state = 'idle';
    this.activeHandle = null;
  }

  async fail(message: string): Promise<RecordingFailure> {
    if (this.state !== 'recording' || !this.activeHandle) {
      throw new Error('Recording is not active.');
    }

    const failure = {
      sessionId: this.activeHandle.sessionId,
      message
    };

    await this.sessionService.markRecordingFailed(this.activeHandle.sessionId, message);

    this.state = 'idle';
    this.activeHandle = null;

    return failure;
  }

  async abortActiveRecording(message: string): Promise<RecordingFailure | null> {
    if (this.state !== 'recording' || !this.activeHandle) {
      return null;
    }

    return this.fail(message);
  }

  getState(): RecorderState {
    return this.state;
  }

  getActiveSessionId(): string | null {
    return this.activeHandle?.sessionId ?? null;
  }
}
