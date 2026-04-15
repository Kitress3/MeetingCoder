import type { SessionStatus } from '@shared/types/session';
import type { AppRuntimeStatus } from '../types/ui';
import { useLocale } from '../hooks/useLocale';

type BadgeStatus = SessionStatus | AppRuntimeStatus;

const statusStyles: Record<BadgeStatus, string> = {
  idle: 'border border-green-500/20 bg-green-500/10 text-green-200',
  recording: 'border border-red-500/20 bg-red-500/10 text-red-200',
  processing_transcript: 'border border-amber-500/20 bg-amber-500/10 text-amber-200',
  transcript_ready: 'border border-sky-500/20 bg-sky-500/10 text-sky-200',
  processing_summary: 'border border-indigo-500/20 bg-indigo-500/10 text-indigo-200',
  processing_spec: 'border border-violet-500/20 bg-violet-500/10 text-violet-200',
  completed: 'border border-green-500/20 bg-green-500/10 text-green-200',
  error: 'border border-red-500/20 bg-red-500/10 text-red-200'
};

const dotStyles: Partial<Record<BadgeStatus, string>> = {
  recording: 'bg-red-400',
  processing_transcript: 'bg-amber-400',
  processing_summary: 'bg-indigo-400',
  processing_spec: 'bg-violet-400'
};

export function StatusBadge({ status }: { status: BadgeStatus }) {
  const { t } = useLocale();
  const statusLabels: Record<BadgeStatus, string> = {
    idle: t('statusIdle'),
    recording: t('statusRecording'),
    processing_transcript: t('statusProcessingTranscript'),
    transcript_ready: t('statusTranscriptReady'),
    processing_summary: t('statusProcessingSummary'),
    processing_spec: t('statusProcessingSpec'),
    completed: t('statusCompleted'),
    error: t('statusError')
  };

  const showPulse = status in dotStyles;
  const dotClassName = dotStyles[status];

  return (
    <span
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium tracking-[0.02em] ${statusStyles[status]}`}
    >
      {showPulse && dotClassName ? (
        <span className="relative flex h-2 w-2">
          <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-70 ${dotClassName}`} />
          <span className={`relative inline-flex h-2 w-2 rounded-full ${dotClassName}`} />
        </span>
      ) : null}
      <span>{statusLabels[status]}</span>
    </span>
  );
}
