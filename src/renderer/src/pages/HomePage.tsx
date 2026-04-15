import { DeviceSelector } from '../components/DeviceSelector';
import { RecordControls } from '../components/RecordControls';
import { StatusBadge } from '../components/StatusBadge';
import { useLocale } from '../hooks/useLocale';
import type { UseRecorderResult } from '../hooks/useRecorder';

type HomePageProps = {
  recorder: UseRecorderResult;
};

export function HomePage({ recorder }: HomePageProps) {
  const { t } = useLocale();
  const {
    apiReady,
    apiError,
    appStatus,
    audioCaptureMode,
    currentSession,
    devices,
    isBusy,
    isRecording,
    latestSessionNotice,
    startRecording,
    stopRecording,
    generateSummary
  } = recorder;

  const processingMessage =
    appStatus === 'processing_transcript'
      ? t('homeStageTranscribing')
      : appStatus === 'processing_summary'
        ? t('homeStageSummary')
        : appStatus === 'processing_spec'
          ? t('homeStageSpec')
          : appStatus === 'completed'
            ? t('homeStageCompleted')
            : null;

  const durationItems = [
    {
      label: t('metricTranscriptionDuration'),
      value: currentSession?.processing.transcriptionDurationMs
    },
    {
      label: t('metricSummaryDuration'),
      value: currentSession?.processing.summaryDurationMs
    },
    {
      label: t('metricSpecDuration'),
      value: currentSession?.processing.specDurationMs
    },
    {
      label: t('metricTotalDuration'),
      value: currentSession?.processing.totalProcessingDurationMs
    }
  ].filter((item) => typeof item.value === 'number');

  const captureModeLabel =
    audioCaptureMode === 'system_audio_only'
      ? t('captureModeSystemOnly')
      : audioCaptureMode === 'microphone_and_system_audio'
        ? t('captureModeMicrophoneAndSystem')
        : t('captureModeMicrophoneOnly');

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-3xl border border-white/8 bg-white/[0.045]">
        <div className="border-b border-white/6 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))] px-5 py-5">
          <p className="text-xs uppercase tracking-[0.28em] text-white/45">{t('status')}</p>
          <div className="mt-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold text-white">meeting-coder</h1>
              <p className="mt-1 max-w-[18rem] text-sm leading-6 text-slate-300">{t('homeIntro')}</p>
            </div>
            <StatusBadge status={appStatus} />
          </div>

          <div className="mt-4 rounded-2xl bg-black/20 px-4 py-3 text-sm text-slate-200">
            {apiReady ? t('homeStatusConnected') : t('homeStatusFallback')}
          </div>

          <div className="mt-3 rounded-2xl bg-black/20 px-4 py-3 text-sm text-slate-300">
            <span className="text-white/55">{t('currentCaptureMode')}：</span>
            <span className="text-white">{captureModeLabel}</span>
          </div>

          {processingMessage ? (
            <div className="mt-3 rounded-2xl border border-indigo-500/18 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-100">
              {processingMessage}
            </div>
          ) : null}
        </div>

        <div className="px-5 py-5">
          <RecordControls
            isBusy={isBusy}
            isRecording={isRecording}
            canGenerateSummary={Boolean(currentSession)}
            onStart={startRecording}
            onStop={stopRecording}
            onGenerateSummary={async () => {
              if (currentSession) {
                await generateSummary(currentSession.sessionId);
              }
            }}
          />
        </div>

        {latestSessionNotice || apiError || durationItems.length > 0 ? (
          <div className="border-t border-white/6 px-5 py-4">
            <div className="space-y-3">
              {latestSessionNotice ? (
                <div className="rounded-2xl border border-sky-500/18 bg-sky-500/10 px-4 py-3 text-sm text-sky-100">
                  {latestSessionNotice}
                </div>
              ) : null}

              {apiError ? (
                <div className="rounded-2xl border border-amber-500/18 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                  {apiError}
                </div>
              ) : null}

              {durationItems.length > 0 ? (
                <div className="rounded-2xl bg-black/15 px-4 py-3">
                  <div className="mb-3 flex items-center gap-3">
                    <span className="h-px flex-1 bg-white/6" />
                    <p className="text-[11px] uppercase tracking-[0.22em] text-white/40">
                      {t('processingMetrics')}
                    </p>
                    <span className="h-px flex-1 bg-white/6" />
                  </div>
                  <div className="grid gap-2">
                    {durationItems.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between gap-4 text-sm text-slate-300"
                      >
                        <span>{item.label}</span>
                        <span className="font-medium text-white">
                          {Math.round((item.value ?? 0) / 100) / 10}s
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>

      <section className="grid gap-4 opacity-90 transition-opacity hover:opacity-100">
        <DeviceSelector label={t('microphoneDevice')} devices={devices.microphones} />
        <DeviceSelector label={t('systemAudioDevice')} devices={devices.systemAudio} />
      </section>
    </div>
  );
}
