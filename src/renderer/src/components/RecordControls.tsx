import { useLocale } from '../hooks/useLocale';

type RecordControlsProps = {
  isBusy: boolean;
  isRecording: boolean;
  canGenerateSummary: boolean;
  onStart: () => Promise<void>;
  onStop: () => Promise<void>;
  onGenerateSummary: () => Promise<void>;
};

export function RecordControls({
  isBusy,
  isRecording,
  canGenerateSummary,
  onStart,
  onStop,
  onGenerateSummary
}: RecordControlsProps) {
  const { t } = useLocale();

  return (
    <section className="rounded-3xl border border-white/10 bg-slate-900/60 p-5">
      <h2 className="text-sm uppercase tracking-[0.2em] text-white/50">{t('recorder')}</h2>
      <div className="mt-4 grid gap-3">
        <button
          className="rounded-2xl bg-accent px-4 py-3 font-medium text-black transition duration-200 hover:bg-green-400 hover:brightness-110 hover:shadow-[0_0_24px_rgba(74,222,128,0.45)] disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isBusy || isRecording}
          type="button"
          onClick={() => void onStart()}
        >
          {t('startRecording')}
        </button>
        <button
          className="rounded-2xl bg-danger px-4 py-3 font-medium text-white transition duration-200 hover:bg-red-500 hover:brightness-110 hover:shadow-[0_0_24px_rgba(248,113,113,0.38)] disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isBusy || !isRecording}
          type="button"
          onClick={() => void onStop()}
        >
          {t('stopRecording')}
        </button>
        <button
          className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 font-medium text-white transition duration-200 hover:border-sky-400/25 hover:bg-sky-400/10 hover:text-sky-50 hover:shadow-[0_0_22px_rgba(96,165,250,0.22)] disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isBusy || !canGenerateSummary}
          type="button"
          onClick={() => void onGenerateSummary()}
        >
          {t('generateSummary')}
        </button>
      </div>
    </section>
  );
}
