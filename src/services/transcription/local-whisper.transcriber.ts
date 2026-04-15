import { execFile } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import type { SessionRecord } from '@shared/types/session';
import type { LocalTranscriptionPreflight } from '@shared/types/settings';
import { pathExists } from '@utils/file';

const execFileAsync = promisify(execFile);
const LOCAL_WHISPER_SCRIPT_PATH = join(process.cwd(), 'scripts', 'local_whisper_transcribe.py');

type PythonCommandSpec = {
  command: string;
  args: string[];
  label: string;
  source: 'env' | 'python' | 'py-3' | 'py';
};

const pythonCandidates: PythonCommandSpec[] = [
  {
    command: 'python',
    args: [],
    label: 'python',
    source: 'python'
  },
  {
    command: 'py',
    args: ['-3'],
    label: 'py -3',
    source: 'py-3'
  },
  {
    command: 'py',
    args: [],
    label: 'py',
    source: 'py'
  }
];

type LocalWhisperResponse = {
  text?: string;
  language?: string;
  duration?: number;
  segments?: Array<{
    id?: number;
    start?: number;
    end?: number;
    text?: string;
  }>;
};

const probePython = async (candidate: PythonCommandSpec): Promise<boolean> => {
  try {
    const result = await execFileAsync(candidate.command, [...candidate.args, '--version'], {
      timeout: 5000
    });
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
    return /python/i.test(output);
  } catch {
    return false;
  }
};

export const resolvePythonCommand = async (): Promise<PythonCommandSpec | null> => {
  if (process.env.MEETING_CODER_PYTHON?.trim()) {
    return {
      command: process.env.MEETING_CODER_PYTHON.trim(),
      args: [],
      label: process.env.MEETING_CODER_PYTHON.trim(),
      source: 'env'
    };
  }

  for (const candidate of pythonCandidates) {
    if (await probePython(candidate)) {
      return candidate;
    }
  }

  return null;
};

export const getLocalTranscriptionPreflight = async (): Promise<LocalTranscriptionPreflight> => {
  const pythonCommand = await resolvePythonCommand();

  if (!pythonCommand) {
    return {
      python: {
        status: 'missing',
        command: null,
        source: null
      },
      fasterWhisper: {
        status: 'missing',
        detail: 'Python 3.10+ was not found in PATH.'
      },
      localTranscriptionReady: false,
      message:
        'Python 3.10+ is missing. Install Python, then run `pip install faster-whisper`.'
    };
  }

  try {
    const { stdout, stderr } = await execFileAsync(
      pythonCommand.command,
      [...pythonCommand.args, '-c', 'import faster_whisper; print("faster-whisper-ready")'],
      {
        timeout: 10000
      }
    );

    const output = `${stdout ?? ''}${stderr ?? ''}`.trim();
    const isReady = output.includes('faster-whisper-ready');

    return {
      python: {
        status: 'available',
        command: pythonCommand.label,
        source: pythonCommand.source
      },
      fasterWhisper: {
        status: isReady ? 'available' : 'missing',
        detail: isReady ? null : output || 'faster-whisper import failed.'
      },
      localTranscriptionReady: isReady,
      message: isReady
        ? `Local transcription is ready via ${pythonCommand.label}.`
        : 'Python is available, but faster-whisper is missing or failed to import.'
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unknown faster-whisper check failure.';
    return {
      python: {
        status: 'available',
        command: pythonCommand.label,
        source: pythonCommand.source
      },
      fasterWhisper: {
        status: 'missing',
        detail
      },
      localTranscriptionReady: false,
      message: 'Python is available, but faster-whisper is missing or failed to import.'
    };
  }
};

export const transcribeWithLocalWhisper = async (
  session: SessionRecord,
  model: string,
  language: string | null,
  audioPath: string
): Promise<LocalWhisperResponse> => {
  if (!(await pathExists(audioPath))) {
    throw new Error(`Transcript audio file was not found at ${audioPath}.`);
  }

  if (!(await pathExists(LOCAL_WHISPER_SCRIPT_PATH))) {
    throw new Error(`Local whisper script was not found at ${LOCAL_WHISPER_SCRIPT_PATH}.`);
  }

  const pythonCommand = await resolvePythonCommand();
  if (!pythonCommand) {
    throw new Error(
      'Local transcription requires Python 3.10+ plus faster-whisper. Install Python, run `pip install faster-whisper`, or set MEETING_CODER_PYTHON.'
    );
  }

  try {
    const outputJsonPath = join(
      tmpdir(),
      `meeting-coder-transcript-${session.sessionId}-${randomUUID()}.json`
    );
    const args = [
      ...pythonCommand.args,
      LOCAL_WHISPER_SCRIPT_PATH,
      '--audio',
      audioPath,
      '--model',
      model,
      '--output-json',
      outputJsonPath
    ];
    if (language) {
      args.push('--language', language);
    }

    const { stderr } = await execFileAsync(pythonCommand.command, args, {
      timeout: 15 * 60 * 1000,
      maxBuffer: 10 * 1024 * 1024,
      encoding: 'utf8'
    });

    if (stderr?.trim()) {
      console.warn('[transcription] local-whisper stderr:', stderr.trim());
    }

    const outputJson = await readFile(outputJsonPath, 'utf8');
    await rm(outputJsonPath, { force: true });
    return JSON.parse(outputJson) as LocalWhisperResponse;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown local-whisper failure.';
    throw new Error(
      `Local transcription failed. Make sure Python 3.10+ and faster-whisper are installed. ${message}`
    );
  }
};
