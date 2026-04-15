export type TranscriptSegment = {
  id: string;
  startSeconds: number | null;
  endSeconds: number | null;
  text: string;
  speaker: string | null;
};

export type TranscriptResult = {
  raw: {
    text: string;
    rawText: string;
    cleanedText: string;
    provider: string;
    model: string;
    language: string;
    generatedAt: string;
    sessionId: string;
    title: string;
    audioPath: string;
    durationSeconds: number | null;
    durationMinutes: number;
    segments: TranscriptSegment[];
    rawSegments: TranscriptSegment[];
    cleanedSegments: TranscriptSegment[];
    postProcess: {
      correctionsPath: string;
      appliedCorrections: Array<{
        from: string;
        to: string;
        replacements: number;
      }>;
    };
  };
  readableText: string;
  provider: string;
  model: string;
};
