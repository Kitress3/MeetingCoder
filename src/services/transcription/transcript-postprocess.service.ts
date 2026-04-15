import { homedir } from 'node:os';
import { join } from 'node:path';
import { ensureDir, pathExists, readJsonFile, writeJsonFile } from '@utils/file';
import type { TranscriptSegment } from './transcription.types';

type TranscriptCorrectionEntry = {
  from: string;
  to: string;
};

type TranscriptCorrectionsFile = {
  replacements: TranscriptCorrectionEntry[];
  notes?: string[];
};

type PostProcessInput = {
  text: string;
  segments: TranscriptSegment[];
};

export type TranscriptPostProcessResult = {
  rawText: string;
  cleanedText: string;
  rawSegments: TranscriptSegment[];
  cleanedSegments: TranscriptSegment[];
  correctionsPath: string;
  appliedCorrections: Array<{
    from: string;
    to: string;
    replacements: number;
  }>;
};

const defaultCorrections: TranscriptCorrectionsFile = {
  replacements: [],
  notes: [
    'Add custom transcript corrections here.',
    'Example: { "from": "name-variant", "to": "canonical-name" }',
    'Example: { "from": "meeting coder", "to": "meeting-coder" }'
  ]
};

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeWhitespace = (value: string): string =>
  value
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const cleanText = (value: string): string => normalizeWhitespace(value);

const applyCorrections = (
  value: string,
  replacements: TranscriptCorrectionEntry[]
): {
  text: string;
  appliedCorrections: Array<{ from: string; to: string; replacements: number }>;
} => {
  let text = value;
  const appliedCorrections: Array<{ from: string; to: string; replacements: number }> = [];

  for (const replacement of replacements) {
    const from = replacement.from.trim();
    const to = replacement.to.trim();

    if (!from || !to || from === to) {
      continue;
    }

    const pattern = new RegExp(escapeRegExp(from), 'gi');
    let replacementsCount = 0;

    text = text.replace(pattern, (match) => {
      replacementsCount += 1;
      return match === from ? to : to;
    });

    if (replacementsCount > 0) {
      appliedCorrections.push({
        from,
        to,
        replacements: replacementsCount
      });
    }
  }

  return { text, appliedCorrections };
};

export class TranscriptPostProcessService {
  private readonly configDir = join(homedir(), '.meeting-coder');
  private readonly correctionsPath = join(this.configDir, 'transcript-corrections.json');

  async process(input: PostProcessInput): Promise<TranscriptPostProcessResult> {
    const config = await this.getCorrections();
    const rawText = input.text.trim();
    const rawSegments = input.segments.map((segment) => ({
      ...segment,
      text: segment.text.trim()
    }));

    const correctedText = applyCorrections(rawText, config.replacements);
    const correctedSegments = rawSegments.map((segment) => {
      const result = applyCorrections(segment.text, config.replacements);
      return {
        ...segment,
        text: cleanText(result.text)
      };
    });

    return {
      rawText,
      cleanedText: cleanText(correctedText.text),
      rawSegments,
      cleanedSegments: correctedSegments,
      correctionsPath: this.correctionsPath,
      appliedCorrections: correctedText.appliedCorrections
    };
  }

  private async getCorrections(): Promise<TranscriptCorrectionsFile> {
    await ensureDir(this.configDir);

    if (!(await pathExists(this.correctionsPath))) {
      await writeJsonFile(this.correctionsPath, defaultCorrections);
      return defaultCorrections;
    }

    const config = await readJsonFile<Partial<TranscriptCorrectionsFile> | null>(
      this.correctionsPath,
      null
    );

    return {
      replacements: Array.isArray(config?.replacements)
        ? config.replacements.filter(
            (entry): entry is TranscriptCorrectionEntry =>
              Boolean(entry?.from?.trim()) && Boolean(entry?.to?.trim())
          )
        : [],
      notes: Array.isArray(config?.notes) ? config.notes : defaultCorrections.notes
    };
  }
}
