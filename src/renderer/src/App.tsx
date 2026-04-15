import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { FloatingPanel } from './components/FloatingPanel';
import { useRecorder } from './hooks/useRecorder';
import { useLocale } from './hooks/useLocale';
import { HomePage } from './pages/HomePage';
import { HistoryPage } from './pages/HistoryPage';
import { SessionDetailPage } from './pages/SessionDetailPage';
import { SettingsPage } from './pages/SettingsPage';
import { getApi } from './lib/api';
import { useAppStore } from './store/appStore';
import type { AppPage } from './types/ui';

function App() {
  const currentPage = useAppStore((state) => state.currentPage);
  const setCurrentPage = useAppStore((state) => state.setCurrentPage);
  const setAppLanguage = useAppStore((state) => state.setAppLanguage);
  const recorder = useRecorder();
  const { t } = useLocale();

  const pageMap: Record<AppPage, ReactElement> = {
    home: <HomePage recorder={recorder} />,
    settings: <SettingsPage />,
    history: <HistoryPage />,
    sessionDetail: <SessionDetailPage />
  };

  useEffect(() => {
    const api = getApi();

    if (!api) {
      return;
    }

    void api.settings
      .get()
      .then((settings) => setAppLanguage(settings.appLanguage))
      .catch(() => undefined);
  }, [setAppLanguage]);

  return (
    <FloatingPanel
      currentPage={currentPage}
      navigation={[
        { id: 'home', label: t('navHome') },
        { id: 'history', label: t('navHistory') },
        { id: 'settings', label: t('navSettings') }
      ]}
      onNavigate={setCurrentPage}
      titleLabel={t('titleDesktopTool')}
    >
      {pageMap[currentPage]}
    </FloatingPanel>
  );
}

export default App;
