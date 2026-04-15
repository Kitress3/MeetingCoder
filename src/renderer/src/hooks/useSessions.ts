import { useEffect, useState } from 'react';
import type { SessionRecord } from '@shared/types/session';
import { getApi, isApiReady } from '../lib/api';
import { useAppStore } from '../store/appStore';

export function useSessions() {
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [selectedSession, setSelectedSession] = useState<SessionRecord | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const currentPage = useAppStore((state) => state.currentPage);
  const selectedSessionId = useAppStore((state) => state.selectedSessionId);
  const setCurrentPage = useAppStore((state) => state.setCurrentPage);
  const setSelectedSessionId = useAppStore((state) => state.setSelectedSessionId);

  const reloadSessions = async (): Promise<void> => {
    const api = getApi();

    if (!api) {
      setApiError('Preload API is unavailable. Session data is disabled.');
      setSessions([]);
      return;
    }

    try {
      const items = await api.sessions.list();
      setSessions(items);
      setApiError(null);
    } catch {
      setApiError('Failed to read sessions.');
    }
  };

  useEffect(() => {
    void reloadSessions();
  }, [currentPage]);

  useEffect(() => {
    if (!selectedSessionId) {
      setSelectedSession(null);
      return;
    }

    const api = getApi();

    if (!api) {
      setApiError('Preload API is unavailable. Session detail is disabled.');
      return;
    }

    void api.sessions
      .get(selectedSessionId)
      .then((session) => {
        setSelectedSession(session);
        setApiError(null);
      })
      .catch(() => setApiError('Failed to load session detail.'));
  }, [selectedSessionId]);

  const openSession = (sessionId: string): void => {
    setSelectedSessionId(sessionId);
    setCurrentPage('sessionDetail');
  };

  const openHistory = (): void => {
    setCurrentPage('history');
  };

  const clearSessionSelection = (): void => {
    setSelectedSessionId(null);
    setSelectedSession(null);
  };

  return {
    apiReady: isApiReady(),
    apiError,
    sessions,
    selectedSession,
    openSession,
    openHistory,
    reloadSessions,
    clearSessionSelection
  };
}
