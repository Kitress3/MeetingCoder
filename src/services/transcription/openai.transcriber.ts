import { readFile } from 'node:fs/promises';
import type { SessionRecord } from '@shared/types/session';
import { pathExists } from '@utils/file';

type OpenAiSegment = {
  id?: number;
  start?: number;
  end?: number;
  text?: string;
};

type OpenAiVerboseTranscriptionResponse = {
  text?: string;
  language?: string;
  duration?: number;
  segments?: OpenAiSegment[];
};

const OPENAI_TRANSCRIPTION_URL = 'https://api.openai.com/v1/audio/transcriptions';

const normalizeLanguageCode = (language: string): string => {
  return language.trim().split(/[-_]/)[0]?.toLowerCase() || 'en';
};

const usesVerboseJson = (model: string): boolean => model === 'whisper-1';

export const transcribeWithOpenAi = async (
  session: SessionRecord,
  apiKey: string,
  model: string,
  language: string | null,
  audioPath: string
): Promise<OpenAiVerboseTranscriptionResponse> => {
  if (!(await pathExists(audioPath))) {
    throw new Error(`Transcript audio file was not found at ${audioPath}.`);
  }

  const audioFile = await readFile(audioPath);
  const formData = new FormData();
  formData.append('file', new Blob([audioFile], { type: 'audio/wav' }), 'transcript-source.wav');
  formData.append('model', model);
  if (language) {
    formData.append('language', normalizeLanguageCode(language));
  }

  if (usesVerboseJson(model)) {
    formData.append('response_format', 'verbose_json');
    formData.append('timestamp_granularities[]', 'segment');
  } else {
    formData.append('response_format', 'json');
  }

  const response = await fetch(OPENAI_TRANSCRIPTION_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`
    },
    body: formData
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI transcription failed (${response.status}): ${errorText}`);
  }

  return (await response.json()) as OpenAiVerboseTranscriptionResponse;
};
