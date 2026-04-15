import { useState } from 'react';
import type { SessionArtifactFile } from '@shared/types/session';
import { StatusBadge } from '../components/StatusBadge';
import { useSessions } from '../hooks/useSessions';
import { getApi } from '../lib/api';
import { useLocale } from '../hooks/useLocale';

const getParentDirectory = (path: string): string => {
  const normalized = path.replace(/[\\/]+$/, '');
  const lastSeparator = Math.max(normalized.lastIndexOf('\\'), normalized.lastIndexOf('/'));
  return lastSeparator > 0 ? normalized.slice(0, lastSeparator) : normalized;
};

const formatValue = (value: string | null): string => {
  if (!value) {
    return 'Not set';
  }

  return new Date(value).toLocaleString();
};

const artifactStateLabel = (artifact: SessionArtifactFile): string => {
  if (artifact.exists) {
    return 'Generated';
  }

  if (artifact.reserved) {
    return 'Reserved';
  }

  return 'Not generated';
};

const artifactStateClass = (artifact: SessionArtifactFile): string => {
  if (artifact.exists) {
    return 'bg-emerald-500/15 text-emerald-200';
  }

  if (artifact.reserved) {
    return 'bg-amber-500/15 text-amber-200';
  }

  return 'bg-white/10 text-slate-200';
};

const detailRows = (rows: Array<{ label: string; value: string }>) => (
  <dl className="grid gap-3 text-sm text-slate-200">
    {rows.map((row) => (
      <div key={row.label} className="grid grid-cols-[140px_1fr] gap-3 border-b border-white/5 pb-3 last:border-0 last:pb-0">
        <dt className="text-slate-400">{row.label}</dt>
        <dd className="break-all text-white">{row.value}</dd>
      </div>
    ))}
  </dl>
);

const previewText = (value: string | null, maxLines = 8): string => {
  if (!value) {
    return 'No preview available.';
  }

  return value.split('\n').slice(0, maxLines).join('\n');
};

export function SessionDetailPage() {
  const { t } = useLocale();
  const { apiReady, apiError, selectedSession, openHistory } = useSessions();
  const [pathMessage, setPathMessage] = useState<string | null>(null);

  const openPath = async (targetPath: string): Promise<void> => {
    const api = getApi();

    if (!api) {
      setPathMessage('Preload API is unavailable. Cannot open folders.');
      return;
    }

    const result = await api.window.openPath(targetPath);
    setPathMessage(result.ok ? t('pathOpened') : result.error ?? t('pathOpenFailed'));
  };

  if (!selectedSession) {
    return (
      <div className="space-y-4">
        {!apiReady ? (
          <div className="rounded-3xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">
            Preload API is unavailable. Session detail is in fallback mode.
          </div>
        ) : null}
        {apiError ? (
          <div className="rounded-3xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">
            {apiError}
          </div>
        ) : null}
        <div className="rounded-3xl border border-white/10 bg-white/5 p-5 text-sm text-slate-300">
          Session not found.
        </div>
      </div>
    );
  }

  const artifacts: SessionArtifactFile[] = [
    selectedSession.capture.sources.microphone,
    selectedSession.capture.sources.system,
    selectedSession.capture.sources.mixed,
    selectedSession.transcript.rawArtifact,
    selectedSession.transcript.readableArtifact,
    selectedSession.summary.summaryArtifact,
    selectedSession.summary.specArtifact
  ];

  return (
    <div className="space-y-4">
      <button
        className="text-sm text-slate-300 transition hover:text-white"
        type="button"
        onClick={openHistory}
      >
        Back to history
      </button>

      {pathMessage ? (
        <div className="rounded-3xl border border-sky-500/20 bg-sky-500/10 p-4 text-sm text-sky-100">
          {pathMessage}
        </div>
      ) : null}

      <section className="rounded-3xl border border-white/10 bg-white/5 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-white">{selectedSession.title}</h1>
            <p className="mt-2 text-sm text-slate-300">
              Protocol-driven view of the current local session directory.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white transition hover:bg-white/10"
                type="button"
                onClick={() => void openPath(selectedSession.sessionDir)}
              >
                {t('openSessionFolder')}
              </button>
              <button
                className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white transition hover:bg-white/10"
                type="button"
                onClick={() =>
                  void openPath(getParentDirectory(selectedSession.transcript.rawArtifact.absolutePath))
                }
              >
                {t('openTranscriptFolder')}
              </button>
              <button
                className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white transition hover:bg-white/10"
                type="button"
                onClick={() =>
                  void openPath(getParentDirectory(selectedSession.summary.summaryArtifact.absolutePath))
                }
              >
                {t('openSummaryFolder')}
              </button>
            </div>
          </div>
          <StatusBadge status={selectedSession.status} />
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-slate-900/60 p-5">
        <h2 className="text-sm uppercase tracking-[0.2em] text-white/50">Metadata Overview</h2>
        <div className="mt-4">
          {detailRows([
            { label: 'sessionId', value: selectedSession.sessionId },
            { label: 'protocolVersion', value: String(selectedSession.version) },
            { label: 'status', value: selectedSession.status },
            { label: 'startedAt', value: formatValue(selectedSession.startedAt) },
            { label: 'endedAt', value: formatValue(selectedSession.endedAt) },
            { label: 'outputDir', value: selectedSession.outputDir },
            { label: 'sessionDir', value: selectedSession.sessionDir },
            { label: 'metadataPath', value: selectedSession.metadataPath }
          ])}
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-slate-900/60 p-5">
        <h2 className="text-sm uppercase tracking-[0.2em] text-white/50">Audio Sources</h2>
        <div className="mt-4">
          {detailRows([
            {
              label: 'microphoneDeviceId',
              value: selectedSession.capture.microphoneDeviceId ?? 'Use system default'
            },
            {
              label: 'systemAudioDeviceId',
              value: selectedSession.capture.systemAudioDeviceId ?? 'Use system default'
            }
          ])}
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-slate-900/60 p-5">
        <h2 className="text-sm uppercase tracking-[0.2em] text-white/50">Pipeline Config</h2>
        <div className="mt-4">
          {detailRows([
            {
              label: 'transcriptProvider',
              value: `${selectedSession.transcript.provider} / ${selectedSession.transcript.model}`
            },
            {
              label: 'summaryProvider',
              value: `${selectedSession.summary.provider} / ${selectedSession.summary.model}`
            },
            {
              label: 'summaryStyle',
              value: selectedSession.summary.style
            }
          ])}
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-slate-900/60 p-5">
        <h2 className="text-sm uppercase tracking-[0.2em] text-white/50">Artifact Status</h2>
        <div className="mt-4 space-y-3">
          {artifacts.map((artifact) => (
            <div
              key={artifact.relativePath}
              className="rounded-2xl border border-white/10 bg-black/20 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-white">{artifact.label}</p>
                  <p className="mt-1 break-all font-mono text-xs text-slate-300">
                    {artifact.relativePath}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${artifactStateClass(artifact)}`}
                >
                  {artifactStateLabel(artifact)}
                </span>
              </div>

              <div className="mt-4 grid gap-2 text-xs text-slate-300">
                <div className="grid grid-cols-[120px_1fr] gap-3">
                  <span className="text-slate-500">Exists</span>
                  <span>{artifact.exists ? 'Yes' : 'No'}</span>
                </div>
                <div className="grid grid-cols-[120px_1fr] gap-3">
                  <span className="text-slate-500">Generated</span>
                  <span>{artifact.exists ? 'Yes' : 'No'}</span>
                </div>
                <div className="grid grid-cols-[120px_1fr] gap-3">
                  <span className="text-slate-500">Reserved</span>
                  <span>{artifact.reserved ? 'Yes' : 'No'}</span>
                </div>
                <div className="grid grid-cols-[120px_1fr] gap-3">
                  <span className="text-slate-500">Absolute Path</span>
                  <span className="break-all font-mono">{artifact.absolutePath}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-slate-900/60 p-5">
        <h2 className="text-sm uppercase tracking-[0.2em] text-white/50">Readable Previews</h2>
        <div className="mt-4 grid gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Transcript</p>
            <pre className="mt-2 whitespace-pre-wrap text-sm text-slate-200">
              {previewText(selectedSession.transcriptText)}
            </pre>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Summary</p>
            <pre className="mt-2 whitespace-pre-wrap text-sm text-slate-200">
              {previewText(selectedSession.summaryText)}
            </pre>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Vibecoding Spec</p>
            <pre className="mt-2 whitespace-pre-wrap text-sm text-slate-200">
              {previewText(selectedSession.vibecodingSpecText)}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
