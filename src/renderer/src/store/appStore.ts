import { create } from 'zustand';
import type { AppLanguage } from '@shared/types/settings';
import type { AppPage } from '../types/ui';

type AppStoreState = {
  currentPage: AppPage;
  appLanguage: AppLanguage;
  selectedSessionId: string | null;
  setAppLanguage: (language: AppLanguage) => void;
  setCurrentPage: (page: AppPage) => void;
  setSelectedSessionId: (sessionId: string | null) => void;
};

export const useAppStore = create<AppStoreState>((set) => ({
  currentPage: 'home',
  appLanguage: 'en-US',
  selectedSessionId: null,
  setAppLanguage: (appLanguage) => set({ appLanguage }),
  setCurrentPage: (page) => set({ currentPage: page }),
  setSelectedSessionId: (selectedSessionId) => set({ selectedSessionId })
}));
