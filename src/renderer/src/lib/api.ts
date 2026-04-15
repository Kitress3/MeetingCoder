export const getApi = () => window.api ?? null;

export const isApiReady = (): boolean => Boolean(window.api);
