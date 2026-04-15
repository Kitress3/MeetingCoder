export type SummaryResult = {
  summaryMarkdown: string;
  vibecodingSpecMarkdown: string;
  provider: string;
  model: string;
  style: string;
};

export type SummaryMode = 'general_fast' | 'programmer_meeting_detailed';

export type SummaryGenerationContext = {
  transcriptText: string;
  transcriptRaw: {
    text?: string;
    rawText?: string;
    cleanedText?: string;
    language?: string;
    provider?: string;
    model?: string;
    durationMinutes?: number;
    topics?: string[];
    segments?: Array<{
      speaker: string | null;
      text: string;
    }>;
    rawSegments?: Array<{
      speaker: string | null;
      text: string;
    }>;
    cleanedSegments?: Array<{
      speaker: string | null;
      text: string;
    }>;
  };
  provider: string;
  model: string;
  summaryMode: SummaryMode;
  classifierReason: string;
  summaryPrompt: string;
  specPrompt: string;
};
