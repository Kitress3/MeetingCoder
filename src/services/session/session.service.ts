import { join } from 'node:path';
import {
  MIC_AUDIO_FILENAME,
  MIXED_AUDIO_FILENAME,
  RAW_AUDIO_DIRNAME,
  SESSION_DIRNAME,
  SESSION_METADATA_FILENAME,
  SESSION_PROTOCOL_VERSION,
  SUMMARY_DIRNAME,
  SUMMARY_FILENAME,
  SYSTEM_AUDIO_FILENAME,
  TRANSCRIPT_DIRNAME,
  TRANSCRIPT_RAW_FILENAME,
  TRANSCRIPT_READABLE_FILENAME,
  VIBECODING_SPEC_FILENAME
} from '@shared/constants/app.constants';
import type {
  SessionArtifactFile,
  SessionCaptureSource,
  SessionMetadata,
  SessionProcessingStage,
  SessionRecord,
  SessionStatus
} from '@shared/types/session';
import { buildSessionTitle } from '@utils/date';
import {
  ensureDir,
  listDirectories,
  pathExists,
  readJsonFile,
  readTextFile,
  removeDir,
  writeBufferFile,
  writeJsonFile,
  writeTextFile
} from '@utils/file';
import type { SummaryResult } from '@services/summary/summary.types';
import type { TranscriptResult } from '@services/transcription/transcription.types';
import type { SessionSeedInput, SessionServiceOptions } from './session.types';

type SessionPaths = {
  outputDir: string;
  sessionsDir: string;
  sessionDir: string;
  metadataPath: string;
  rawAudioDir: string;
  transcriptDir: string;
  summaryDir: string;
  micAudioPath: string;
  systemAudioPath: string;
  mixedAudioPath: string;
  transcriptRawPath: string;
  transcriptReadablePath: string;
  summaryPath: string;
  specPath: string;
};

const createArtifact = (
  kind: SessionArtifactFile['kind'],
  label: string,
  absolutePath: string,
  relativePath: string,
  reserved = true
): SessionArtifactFile => ({
  kind,
  label,
  absolutePath,
  relativePath,
  exists: false,
  state: 'pending',
  reserved
});

export class SessionService {
  constructor(private readonly options: SessionServiceOptions) {}

  async repairInterruptedRecordings(message: string): Promise<SessionRecord[]> {
    const sessionsDir = await this.getSessionsDir();
    const directories = await listDirectories(sessionsDir);
    const repairedSessions: SessionRecord[] = [];

    for (const sessionId of directories) {
      const session = await this.getSession(sessionId);

      if (!session || session.status !== 'recording') {
        continue;
      }

      repairedSessions.push(await this.markRecordingFailed(sessionId, message));
    }

    return repairedSessions;
  }

  async listSessions(): Promise<SessionRecord[]> {
    const sessionsDir = await this.getSessionsDir();
    const directories = await listDirectories(sessionsDir);
    const sessions = await Promise.all(
      directories.map(async (sessionId) => this.getSession(sessionId))
    );

    return sessions
      .filter((session): session is SessionRecord => Boolean(session))
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async clearAllSessions(): Promise<{ deletedCount: number }> {
    const sessionsDir = await this.getSessionsDir();
    const directories = await listDirectories(sessionsDir);

    await Promise.all(directories.map((sessionId) => removeDir(join(sessionsDir, sessionId))));

    console.info('[session] cleared all sessions', {
      deletedCount: directories.length,
      sessionsDir
    });

    return {
      deletedCount: directories.length
    };
  }

  async getSession(sessionId: string): Promise<SessionRecord | null> {
    const paths = await this.getSessionPaths(sessionId);
    const metadata = await readJsonFile<SessionMetadata | null>(paths.metadataPath, null);

    if (!metadata) {
      return null;
    }

    return this.hydrateRecord(this.normalizeMetadata(metadata));
  }

  async requireSession(sessionId: string): Promise<SessionRecord> {
    const session = await this.getSession(sessionId);

    if (!session) {
      throw new Error(`Session "${sessionId}" was not found.`);
    }

    return session;
  }

  async createSession(input: SessionSeedInput): Promise<SessionRecord> {
    const settings = await this.options.settingsService.get();
    const createdAt = new Date().toISOString();
    const sessionId = `session-${createdAt
      .replaceAll(':', '-')
      .replaceAll('.', '-')
      .replace('T', '_')
      .replace('Z', '')}`;
    const paths = this.buildSessionPaths(settings.outputDir, sessionId);

    await this.ensureSessionStructure(paths);

    const metadata: SessionMetadata = {
      version: SESSION_PROTOCOL_VERSION,
      sessionId,
      title: buildSessionTitle(createdAt),
      status: 'idle',
      createdAt,
      startedAt: null,
      endedAt: null,
      updatedAt: createdAt,
      outputDir: settings.outputDir,
      sessionDir: paths.sessionDir,
      metadataPath: paths.metadataPath,
      capture: {
        mode: input.audioCaptureMode,
        microphoneDeviceId: input.microphoneDeviceId,
        systemAudioDeviceId: input.systemAudioDeviceId,
        sources: {
          microphone: createArtifact(
            'audio',
            'Microphone Audio',
            paths.micAudioPath,
            `${RAW_AUDIO_DIRNAME}/${MIC_AUDIO_FILENAME}`
          ),
          system: createArtifact(
            'audio',
            'System Audio',
            paths.systemAudioPath,
            `${RAW_AUDIO_DIRNAME}/${SYSTEM_AUDIO_FILENAME}`
          ),
          mixed: createArtifact(
            'audio',
            'Mixed Audio',
            paths.mixedAudioPath,
            `${RAW_AUDIO_DIRNAME}/${MIXED_AUDIO_FILENAME}`
          )
        }
      },
      transcript: {
        provider: settings.transcriptProvider,
        model: settings.transcriptModel,
        rawArtifact: createArtifact(
          'transcript',
          'Raw Transcript JSON',
          paths.transcriptRawPath,
          `${TRANSCRIPT_DIRNAME}/${TRANSCRIPT_RAW_FILENAME}`
        ),
        readableArtifact: createArtifact(
          'transcript',
          'Readable Transcript',
          paths.transcriptReadablePath,
          `${TRANSCRIPT_DIRNAME}/${TRANSCRIPT_READABLE_FILENAME}`
        )
      },
      summary: {
        provider: settings.summaryProvider,
        model: settings.summaryModel,
        style: settings.summaryStyle,
        summaryArtifact: createArtifact(
          'summary',
          'Meeting Summary',
          paths.summaryPath,
          `${SUMMARY_DIRNAME}/${SUMMARY_FILENAME}`
        ),
        specArtifact: createArtifact(
          'spec',
          'Vibecoding Spec',
          paths.specPath,
          `${SUMMARY_DIRNAME}/${VIBECODING_SPEC_FILENAME}`
        )
      },
      processing: {
        currentStage: 'idle',
        transcriptionDurationMs: null,
        summaryDurationMs: null,
        specDurationMs: null,
        totalProcessingDurationMs: null
      },
      errorMessage: null
    };

    await this.writeMetadata(metadata);
    return this.hydrateRecord(metadata);
  }

  async updateStatus(sessionId: string, status: SessionStatus, errorMessage?: string | null) {
    const metadata = await this.requireMetadata(sessionId);
    metadata.status = status;
    metadata.updatedAt = new Date().toISOString();
    metadata.errorMessage = errorMessage ?? null;
    if (status === 'idle' && metadata.processing.currentStage !== 'completed') {
      metadata.processing.currentStage = 'idle';
    }
    if (status === 'completed') {
      metadata.processing.currentStage = 'completed';
    }
    await this.writeMetadata(metadata);
    console.info('[session] metadata updated', {
      sessionId,
      status,
      errorMessage: metadata.errorMessage
    });
    return this.hydrateRecord(metadata);
  }

  async attachPlaceholderAudio(sessionId: string): Promise<void> {
    const metadata = await this.requireMetadata(sessionId);
    metadata.capture.sources = await this.refreshCaptureArtifacts(metadata.capture.sources);
    metadata.updatedAt = new Date().toISOString();
    await this.writeMetadata(metadata);
  }

  async saveMicrophoneAudio(sessionId: string, audioData: Uint8Array): Promise<SessionRecord> {
    const metadata = await this.requireMetadata(sessionId);

    await writeBufferFile(metadata.capture.sources.microphone.absolutePath, audioData);

    metadata.capture.sources.microphone = await this.refreshArtifact(
      metadata.capture.sources.microphone
    );
    metadata.updatedAt = new Date().toISOString();
    await this.writeMetadata(metadata);
    return this.hydrateRecord(metadata);
  }

  async saveSystemAudio(sessionId: string, audioData: Uint8Array): Promise<SessionRecord> {
    const metadata = await this.requireMetadata(sessionId);

    await writeBufferFile(metadata.capture.sources.system.absolutePath, audioData);

    metadata.capture.sources.system = await this.refreshArtifact(metadata.capture.sources.system);
    metadata.updatedAt = new Date().toISOString();
    await this.writeMetadata(metadata);
    return this.hydrateRecord(metadata);
  }

  async saveMixedAudio(sessionId: string, audioData: Uint8Array): Promise<SessionRecord> {
    const metadata = await this.requireMetadata(sessionId);

    await writeBufferFile(metadata.capture.sources.mixed.absolutePath, audioData);

    metadata.capture.sources.mixed = await this.refreshArtifact(metadata.capture.sources.mixed);
    metadata.updatedAt = new Date().toISOString();
    await this.writeMetadata(metadata);
    return this.hydrateRecord(metadata);
  }

  async markRecordingStarted(sessionId: string, startedAt: string): Promise<SessionRecord> {
    const metadata = await this.requireMetadata(sessionId);
    metadata.status = 'recording';
    metadata.startedAt = metadata.startedAt ?? startedAt;
    metadata.endedAt = null;
    metadata.updatedAt = new Date().toISOString();
    await this.writeMetadata(metadata);
    return this.hydrateRecord(metadata);
  }

  async markRecordingStopped(sessionId: string): Promise<SessionRecord> {
    const metadata = await this.requireMetadata(sessionId);
    metadata.status = 'idle';
    metadata.endedAt = new Date().toISOString();
    metadata.updatedAt = metadata.endedAt;
    await this.writeMetadata(metadata);
    return this.hydrateRecord(metadata);
  }

  async markRecordingFailed(sessionId: string, message: string): Promise<SessionRecord> {
    const metadata = await this.requireMetadata(sessionId);
    metadata.status = 'error';
    metadata.errorMessage = message;
    metadata.processing.currentStage = 'idle';
    metadata.endedAt = new Date().toISOString();
    metadata.updatedAt = metadata.endedAt;
    await this.writeMetadata(metadata);
    console.error('[session] metadata updated', {
      sessionId,
      status: metadata.status,
      errorMessage: message
    });
    return this.hydrateRecord(metadata);
  }

  async saveTranscript(sessionId: string, transcript: TranscriptResult): Promise<SessionRecord> {
    const metadata = await this.requireMetadata(sessionId);

    await writeJsonFile(metadata.transcript.rawArtifact.absolutePath, transcript.raw);
    await writeTextFile(metadata.transcript.readableArtifact.absolutePath, transcript.readableText);

    metadata.transcript.provider = transcript.provider;
    metadata.transcript.model = transcript.model;
    metadata.transcript.rawArtifact = await this.refreshArtifact(metadata.transcript.rawArtifact);
    metadata.transcript.readableArtifact = await this.refreshArtifact(
      metadata.transcript.readableArtifact
    );
    metadata.status = 'transcript_ready';
    metadata.processing.currentStage = 'idle';
    metadata.updatedAt = new Date().toISOString();

    await this.writeMetadata(metadata);
    console.info('[session] transcript saved', {
      sessionId,
      status: metadata.status,
      rawArtifact: metadata.transcript.rawArtifact.absolutePath,
      readableArtifact: metadata.transcript.readableArtifact.absolutePath
    });
    return this.hydrateRecord(metadata);
  }

  async saveSummary(sessionId: string, summary: SummaryResult): Promise<SessionRecord> {
    const metadata = await this.requireMetadata(sessionId);

    try {
      await writeTextFile(metadata.summary.summaryArtifact.absolutePath, summary.summaryMarkdown);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown summary file write failure.';
      throw new Error(`Summary failed: summary file write failed. ${message}`);
    }

    try {
      await writeTextFile(metadata.summary.specArtifact.absolutePath, summary.vibecodingSpecMarkdown);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown spec file write failure.';
      throw new Error(
        `Summary failed: spec file write failed. summary.md was written successfully, but vibecoding_spec.md could not be saved. ${message}`
      );
    }

    metadata.summary.provider = summary.provider;
    metadata.summary.model = summary.model;
    metadata.summary.style = summary.style;
    metadata.summary.summaryArtifact = await this.refreshArtifact(
      metadata.summary.summaryArtifact
    );
    metadata.summary.specArtifact = await this.refreshArtifact(metadata.summary.specArtifact);
    metadata.status = 'completed';
    metadata.processing.currentStage = 'completed';
    metadata.updatedAt = new Date().toISOString();

    await this.writeMetadata(metadata);
    console.info('[session] summary saved', {
      sessionId,
      status: metadata.status,
      summaryArtifact: metadata.summary.summaryArtifact.absolutePath,
      specArtifact: metadata.summary.specArtifact.absolutePath
    });
    return this.hydrateRecord(metadata);
  }

  async updateProcessing(
    sessionId: string,
    patch: Partial<SessionMetadata['processing']>
  ): Promise<SessionRecord> {
    const metadata = await this.requireMetadata(sessionId);
    metadata.processing = {
      ...metadata.processing,
      ...patch
    };
    metadata.updatedAt = new Date().toISOString();
    await this.writeMetadata(metadata);
    console.info('[session] processing updated', {
      sessionId,
      processing: metadata.processing
    });
    return this.hydrateRecord(metadata);
  }

  private async getSessionsDir(): Promise<string> {
    const settings = await this.options.settingsService.get();
    const sessionsDir = join(settings.outputDir, SESSION_DIRNAME);
    await ensureDir(sessionsDir);
    return sessionsDir;
  }

  private buildSessionPaths(outputDir: string, sessionId: string): SessionPaths {
    const sessionsDir = join(outputDir, SESSION_DIRNAME);
    const sessionDir = join(sessionsDir, sessionId);
    const rawAudioDir = join(sessionDir, RAW_AUDIO_DIRNAME);
    const transcriptDir = join(sessionDir, TRANSCRIPT_DIRNAME);
    const summaryDir = join(sessionDir, SUMMARY_DIRNAME);

    return {
      outputDir,
      sessionsDir,
      sessionDir,
      metadataPath: join(sessionDir, SESSION_METADATA_FILENAME),
      rawAudioDir,
      transcriptDir,
      summaryDir,
      micAudioPath: join(rawAudioDir, MIC_AUDIO_FILENAME),
      systemAudioPath: join(rawAudioDir, SYSTEM_AUDIO_FILENAME),
      mixedAudioPath: join(rawAudioDir, MIXED_AUDIO_FILENAME),
      transcriptRawPath: join(transcriptDir, TRANSCRIPT_RAW_FILENAME),
      transcriptReadablePath: join(transcriptDir, TRANSCRIPT_READABLE_FILENAME),
      summaryPath: join(summaryDir, SUMMARY_FILENAME),
      specPath: join(summaryDir, VIBECODING_SPEC_FILENAME)
    };
  }

  private async getSessionPaths(sessionId: string): Promise<SessionPaths> {
    const settings = await this.options.settingsService.get();
    return this.buildSessionPaths(settings.outputDir, sessionId);
  }

  private async ensureSessionStructure(paths: SessionPaths): Promise<void> {
    await ensureDir(paths.sessionsDir);
    await ensureDir(paths.sessionDir);
    await ensureDir(paths.rawAudioDir);
    await ensureDir(paths.transcriptDir);
    await ensureDir(paths.summaryDir);
  }

  private async writeMetadata(metadata: SessionMetadata): Promise<void> {
    await writeJsonFile(metadata.metadataPath, metadata);
  }

  private async requireMetadata(sessionId: string): Promise<SessionMetadata> {
    const session = await this.requireSession(sessionId);
    const {
      transcriptText: _transcriptText,
      summaryText: _summaryText,
      vibecodingSpecText: _vibecodingSpecText,
      ...metadata
    } = session;
    return metadata;
  }

  private async hydrateRecord(metadata: SessionMetadata): Promise<SessionRecord> {
    const refreshedMetadata = await this.refreshMetadata(metadata);
    const transcriptText = refreshedMetadata.transcript.readableArtifact.exists
      ? await readTextFile(refreshedMetadata.transcript.readableArtifact.absolutePath, '')
      : null;
    const summaryText = refreshedMetadata.summary.summaryArtifact.exists
      ? await readTextFile(refreshedMetadata.summary.summaryArtifact.absolutePath, '')
      : null;
    const vibecodingSpecText = refreshedMetadata.summary.specArtifact.exists
      ? await readTextFile(refreshedMetadata.summary.specArtifact.absolutePath, '')
      : null;

    if (JSON.stringify(refreshedMetadata) !== JSON.stringify(metadata)) {
      await this.writeMetadata(refreshedMetadata);
    }

    return {
      ...refreshedMetadata,
      transcriptText,
      summaryText,
      vibecodingSpecText
    };
  }

  private async refreshMetadata(metadata: SessionMetadata): Promise<SessionMetadata> {
    return {
      ...metadata,
      capture: {
        ...metadata.capture,
        sources: await this.refreshCaptureArtifacts(metadata.capture.sources)
      },
      transcript: {
        ...metadata.transcript,
        rawArtifact: await this.refreshArtifact(metadata.transcript.rawArtifact),
        readableArtifact: await this.refreshArtifact(metadata.transcript.readableArtifact)
      },
      summary: {
        ...metadata.summary,
        summaryArtifact: await this.refreshArtifact(metadata.summary.summaryArtifact),
        specArtifact: await this.refreshArtifact(metadata.summary.specArtifact)
      }
    };
  }

  private async refreshCaptureArtifacts(
    sources: Record<SessionCaptureSource, SessionArtifactFile>
  ): Promise<Record<SessionCaptureSource, SessionArtifactFile>> {
    return {
      microphone: await this.refreshArtifact(sources.microphone),
      system: await this.refreshArtifact(sources.system),
      mixed: await this.refreshArtifact(sources.mixed)
    };
  }

  private async refreshArtifact(artifact: SessionArtifactFile): Promise<SessionArtifactFile> {
    const exists = await pathExists(artifact.absolutePath);

    return {
      ...artifact,
      exists,
      state: exists ? 'ready' : artifact.state === 'ready' ? 'missing' : artifact.state,
      reserved: artifact.reserved
    };
  }

  private normalizeMetadata(metadata: SessionMetadata): SessionMetadata {
    return {
      ...metadata,
      startedAt: metadata.startedAt ?? null,
      endedAt: metadata.endedAt ?? null,
      capture: {
        ...metadata.capture,
        mode: metadata.capture.mode ?? 'microphone_only',
        sources: {
          microphone: this.normalizeArtifact(metadata.capture.sources.microphone),
          system: this.normalizeArtifact(metadata.capture.sources.system),
          mixed: this.normalizeArtifact(metadata.capture.sources.mixed)
        }
      },
      transcript: {
        ...metadata.transcript,
        rawArtifact: this.normalizeArtifact(metadata.transcript.rawArtifact),
        readableArtifact: this.normalizeArtifact(metadata.transcript.readableArtifact)
      },
      summary: {
        ...metadata.summary,
        summaryArtifact: this.normalizeArtifact(metadata.summary.summaryArtifact),
        specArtifact: this.normalizeArtifact(metadata.summary.specArtifact)
      },
      processing: {
        currentStage: metadata.processing?.currentStage ?? 'idle',
        transcriptionDurationMs: metadata.processing?.transcriptionDurationMs ?? null,
        summaryDurationMs: metadata.processing?.summaryDurationMs ?? null,
        specDurationMs: metadata.processing?.specDurationMs ?? null,
        totalProcessingDurationMs: metadata.processing?.totalProcessingDurationMs ?? null
      }
    };
  }

  private normalizeArtifact(artifact: SessionArtifactFile): SessionArtifactFile {
    return {
      ...artifact,
      reserved: artifact.reserved ?? true
    };
  }
}
