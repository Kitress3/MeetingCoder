import type { SessionRecord } from '@shared/types/session';
import type { Settings } from '@shared/types/settings';
import type { SummaryMode } from './summary.types';

type TranscriptSegment = {
  id?: string | number;
  startSeconds?: number | null;
  endSeconds?: number | null;
  text?: string;
  speaker?: string | null;
};

type TranscriptRawPayload = {
  text?: string;
  rawText?: string;
  cleanedText?: string;
  language?: string;
  durationMinutes?: number;
  durationSeconds?: number | null;
  provider?: string;
  model?: string;
  segments?: TranscriptSegment[];
  rawSegments?: TranscriptSegment[];
  cleanedSegments?: TranscriptSegment[];
};

export const buildSummaryPrompt = (
  session: SessionRecord,
  settings: Settings,
  transcriptText: string,
  transcriptRaw: TranscriptRawPayload,
  mode: SummaryMode
): string => {
  const transcriptBody =
    transcriptRaw.rawText || transcriptText || transcriptRaw.text || 'Transcript unavailable.';
  const segmentPreview = (transcriptRaw.rawSegments ?? transcriptRaw.segments ?? [])
    .filter((segment) => segment.text?.trim())
    .slice(0, 8)
    .map((segment) => {
      const speaker = segment.speaker?.trim() || 'Unknown';
      return `- ${speaker}: ${segment.text?.trim()}`;
    })
    .join('\n');

  const isDetailed = mode === 'programmer_meeting_detailed';

  return [
    'You are summarizing a programmer meeting transcript.',
    'Write concise, accurate Markdown.',
    'If you answer in Chinese, you must use Simplified Chinese only. Never use Traditional Chinese characters.',
    'If details are missing or ambiguous, explicitly say "Uncertain" or "Needs confirmation" instead of inventing facts.',
    'Keep the output compact. Prefer short bullets and short sentences.',
    'Do not repeat the transcript. Do not add filler.',
    '',
    `Requested style: ${settings.summaryStyle}`,
    `Transcript language hint: ${settings.transcriptLanguage}`,
    `Session ID: ${session.sessionId}`,
    `Session title: ${session.title}`,
    `Transcript provider: ${transcriptRaw.provider ?? session.transcript.provider}`,
    `Transcript model: ${transcriptRaw.model ?? session.transcript.model}`,
    `Duration minutes: ${String(transcriptRaw.durationMinutes ?? 'unknown')}`,
    '',
    isDetailed
      ? 'Generate a detailed programmer meeting summary in this structure:'
      : 'Generate a meeting summary in this structure:',
    '1. Title',
    isDetailed ? '2. Meeting goal / requested feature' : '2. Overview',
    '3. Key decisions',
    isDetailed ? '4. Confirmed requirements' : '4. Action items',
    isDetailed ? '5. Constraints / technical notes' : '5. Open questions',
    ...(isDetailed ? ['6. Action items', '7. Open questions'] : []),
    '',
    'Formatting rules:',
    isDetailed
      ? '- Keep each section to 2-5 bullets when there is enough information.'
      : '- Keep each section to 1-3 bullets at most.',
    isDetailed
      ? '- Preserve concrete product requirements, implementation constraints, and unresolved questions.'
      : '- Keep the whole response under 220 Chinese characters when the transcript is very short.',
    '',
    'Transcript:',
    transcriptBody,
    ...(segmentPreview ? ['', 'Transcript segment preview:', segmentPreview] : [])
  ].join('\n');
};

export const buildVibeCodingSpecPrompt = (
  session: SessionRecord,
  settings: Settings,
  transcriptText: string,
  transcriptRaw: TranscriptRawPayload,
  mode: SummaryMode
): string => {
  const transcriptBody =
    transcriptRaw.rawText || transcriptText || transcriptRaw.text || 'Transcript unavailable.';
  const segmentPreview = (transcriptRaw.rawSegments ?? transcriptRaw.segments ?? [])
    .filter((segment) => segment.text?.trim())
    .slice(0, 6)
    .map((segment) => {
      const speaker = segment.speaker?.trim() || 'Unknown';
      return `- ${speaker}: ${segment.text?.trim()}`;
    })
    .join('\n');

  const isDetailed = mode === 'programmer_meeting_detailed';

  return [
    'You are generating a concise vibecoding spec for a coding agent from a programmer meeting transcript.',
    'Write Markdown only.',
    isDetailed
      ? 'Keep the output concrete, implementation-oriented, and sufficiently detailed for a coding agent to continue.'
      : 'Keep the output concrete and short.',
    'If you answer in Chinese, you must use Simplified Chinese only. Never use Traditional Chinese characters.',
    'Ground every requirement in the transcript.',
    'If something is unclear, keep the section but write "Needs confirmation" instead of leaving it blank.',
    'Do not invent implementation details that are not supported by the transcript.',
    '',
    `Requested style: ${settings.summaryStyle}`,
    `Session ID: ${session.sessionId}`,
    `Session title: ${session.title}`,
    `Transcript language hint: ${settings.transcriptLanguage}`,
    '',
    'Produce this structure:',
    '# vibecoding_spec',
    '## Product / feature goal',
    '## Confirmed requirements',
    '## Constraints',
    '## Proposed implementation plan',
    '## Risks / unknowns',
    '## Agent handoff checklist',
    '',
    'Use bullets where possible. Keep each section non-empty.',
    isDetailed
      ? 'Keep each section to 2-5 bullets when the transcript supports it.'
      : 'Keep each section to 1-3 bullets.',
    isDetailed
      ? 'When product, API, data, UI, or workflow requirements are mentioned, capture them explicitly.'
      : 'Keep the whole response compact and implementation-oriented.',
    ...(segmentPreview ? ['', 'Transcript segment preview:', segmentPreview] : []),
    '',
    'Transcript:',
    transcriptBody
  ].join('\n');
};

export const buildSummaryModeClassifierPrompt = (
  session: SessionRecord,
  transcriptText: string,
  transcriptRaw: TranscriptRawPayload
): string => {
  const transcriptBody =
    transcriptRaw.rawText || transcriptText || transcriptRaw.text || 'Transcript unavailable.';
  const segmentPreview = (transcriptRaw.rawSegments ?? transcriptRaw.segments ?? [])
    .filter((segment) => segment.text?.trim())
    .slice(0, 6)
    .map((segment) => `- ${segment.text?.trim()}`)
    .join('\n');

  return [
    'Decide whether this transcript is a programmer meeting, feature discussion, requirements interview, bug triage, architecture review, or implementation planning conversation.',
    'Return JSON only.',
    'Use this exact schema:',
    '{"isProgrammerMeeting":true|false,"reason":"short reason"}',
    'Set isProgrammerMeeting=true only when the transcript is clearly about software building, product requirements, coding tasks, bugs, APIs, technical implementation, or developer coordination.',
    'If the transcript sounds like gaming chat, casual conversation, storytelling, or non-software content, set it to false.',
    `Session title: ${session.title}`,
    'Transcript:',
    transcriptBody,
    ...(segmentPreview ? ['', 'Segment preview:', segmentPreview] : [])
  ].join('\n');
};
