/// <reference types="vite/client" />

import type { MeetingCoderApi } from '@shared/types/ipc';

declare global {
  interface Window {
    api: MeetingCoderApi;
    __bridgeStatus?: {
      loaded: boolean;
      namespaces: string[];
      loadedAt: string;
    };
  }
}

export {};
