import type { SessionRecord } from '@shared/types/session';
import { StatusBadge } from './StatusBadge';

type SessionCardProps = {
  session: SessionRecord;
  onOpen: () => void;
  onOpenFolder?: () => void;
  openLabel?: string;
  openFolderLabel?: string;
};

export function SessionCard({
  session,
  onOpen,
  onOpenFolder,
  openLabel = 'View Details',
  openFolderLabel = 'Open Session Folder'
}: SessionCardProps) {
  const transcriptReady = session.transcript.readableArtifact.exists;
  const summaryReady = session.summary.summaryArtifact.exists;
  const specReady = session.summary.specArtifact.exists;

  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-5 text-left transition hover:bg-white/10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">{session.title}</h2>
          <p className="mt-1 break-all text-xs text-slate-400">{session.sessionId}</p>
        </div>
        <StatusBadge status={session.status} />
      </div>
      <div className="mt-4 grid gap-2 text-xs text-slate-300">
        <div className="grid grid-cols-[90px_1fr] gap-3">
          <span className="text-slate-500">Started</span>
          <span>{session.startedAt ? new Date(session.startedAt).toLocaleString() : 'Not started'}</span>
        </div>
        <div className="grid grid-cols-[90px_1fr] gap-3">
          <span className="text-slate-500">Ended</span>
          <span>{session.endedAt ? new Date(session.endedAt).toLocaleString() : 'Not ended'}</span>
        </div>
        <div className="grid grid-cols-[90px_1fr] gap-3">
          <span className="text-slate-500">Output</span>
          <span className="break-all">{session.outputDir}</span>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <span className={`rounded-full px-2 py-1 ${transcriptReady ? 'bg-sky-500/15 text-sky-200' : 'bg-white/10 text-slate-300'}`}>
          transcript {transcriptReady ? 'ready' : 'pending'}
        </span>
        <span className={`rounded-full px-2 py-1 ${summaryReady ? 'bg-emerald-500/15 text-emerald-200' : 'bg-white/10 text-slate-300'}`}>
          summary {summaryReady ? 'ready' : 'pending'}
        </span>
        <span className={`rounded-full px-2 py-1 ${specReady ? 'bg-violet-500/15 text-violet-200' : 'bg-white/10 text-slate-300'}`}>
          spec {specReady ? 'ready' : 'pending'}
        </span>
      </div>
      <div className="mt-4 flex gap-3">
        <button
          className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white transition hover:bg-white/10"
          type="button"
          onClick={onOpen}
        >
          {openLabel}
        </button>
        {onOpenFolder ? (
          <button
            className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white transition hover:bg-white/10"
            type="button"
            onClick={onOpenFolder}
          >
            {openFolderLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
