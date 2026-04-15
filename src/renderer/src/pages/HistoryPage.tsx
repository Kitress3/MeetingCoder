import { useState } from 'react';
import { SessionCard } from '../components/SessionCard';
import { useLocale } from '../hooks/useLocale';
import { useSessions } from '../hooks/useSessions';
import { getApi } from '../lib/api';

export function HistoryPage() {
  const { t } = useLocale();
  const { apiReady, apiError, sessions, openSession, reloadSessions, clearSessionSelection } =
    useSessions();
  const [pathMessage, setPathMessage] = useState<string | null>(null);
  const [historyMessage, setHistoryMessage] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const openSessionFolder = async (path: string): Promise<void> => {
    const api = getApi();

    if (!api) {
      setPathMessage(t('historyOpenPathUnavailable'));
      return;
    }

    const result = await api.window.openPath(path);
    setPathMessage(result.ok ? t('pathOpened') : result.error ?? t('pathOpenFailed'));
  };

  const clearAllHistory = async (): Promise<void> => {
    const api = getApi();

    if (!api) {
      setHistoryMessage(t('historyClearUnavailable'));
      return;
    }

    if (sessions.length === 0) {
      setHistoryMessage(t('clearHistoryEmpty'));
      return;
    }

    try {
      const result = await api.sessions.clearAll();
      clearSessionSelection();
      await reloadSessions();
      setHistoryMessage(result.deletedCount > 0 ? t('clearHistorySuccess') : t('clearHistoryEmpty'));
      setPathMessage(null);
      setShowClearConfirm(false);
    } catch {
      setHistoryMessage(t('clearHistoryFailed'));
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-white/10 bg-white/5 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-white">{t('navHistory')}</h1>
            <p className="mt-1 text-sm text-slate-300">{t('historyIntro')}</p>
          </div>
          <button
            className="rounded-2xl border border-red-500/30 bg-red-500/15 px-4 py-2 text-sm font-medium text-red-100 transition hover:bg-red-500/25 hover:text-white"
            type="button"
            onClick={() => setShowClearConfirm(true)}
          >
            {t('clearHistory')}
          </button>
        </div>
      </section>

      {showClearConfirm ? (
        <div className="rounded-3xl border border-red-500/25 bg-slate-950/80 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.35)] backdrop-blur">
          <h2 className="text-base font-semibold text-white">{t('clearHistoryTitle')}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">{t('clearHistoryConfirm')}</p>
          <div className="mt-4 flex gap-3">
            <button
              className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white transition hover:bg-white/10"
              type="button"
              onClick={() => setShowClearConfirm(false)}
            >
              {t('cancel')}
            </button>
            <button
              className="rounded-2xl border border-red-500/30 bg-red-500/20 px-4 py-2 text-sm font-medium text-red-100 transition hover:bg-red-500/30 hover:text-white"
              type="button"
              onClick={() => void clearAllHistory()}
            >
              {t('confirm')}
            </button>
          </div>
        </div>
      ) : null}

      {!apiReady ? (
        <div className="rounded-3xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">
          {t('historyApiUnavailable')}
        </div>
      ) : null}

      {apiError ? (
        <div className="rounded-3xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">
          {apiError}
        </div>
      ) : null}

      {pathMessage ? (
        <div className="rounded-3xl border border-sky-500/20 bg-sky-500/10 p-4 text-sm text-sky-100">
          {pathMessage}
        </div>
      ) : null}

      {historyMessage ? (
        <div className="rounded-3xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-100">
          {historyMessage}
        </div>
      ) : null}

      {sessions.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/15 bg-white/5 p-6 text-sm text-slate-300">
          {t('historyEmpty')}
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => (
            <SessionCard
              key={session.sessionId}
              session={session}
              onOpen={() => openSession(session.sessionId)}
              onOpenFolder={() => void openSessionFolder(session.sessionDir)}
              openLabel={t('viewDetails')}
              openFolderLabel={t('openSessionFolder')}
            />
          ))}
        </div>
      )}
    </div>
  );
}
