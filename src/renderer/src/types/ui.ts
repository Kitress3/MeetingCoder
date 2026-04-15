export type AppPage = 'home' | 'settings' | 'history' | 'sessionDetail';

export type AppRuntimeStatus =
  | 'idle'
  | 'recording'
  | 'processing_transcript'
  | 'processing_summary'
  | 'processing_spec'
  | 'completed'
  | 'error';
