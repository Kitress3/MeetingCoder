export const logger = {
  info: (...args: unknown[]) => console.log('[meeting-coder]', ...args),
  warn: (...args: unknown[]) => console.warn('[meeting-coder]', ...args),
  error: (...args: unknown[]) => console.error('[meeting-coder]', ...args)
};
