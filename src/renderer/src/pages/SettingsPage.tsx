import { useEffect, useState } from 'react';
import type { Settings } from '@shared/types/settings';
import { PathSelector } from '../components/PathSelector';
import { DeviceSelector } from '../components/DeviceSelector';
import { useLocale } from '../hooks/useLocale';
import { useSettings } from '../hooks/useSettings';
import { getApi } from '../lib/api';

const transcriptProviderOptions = ['local-whisper', 'openai'] as const;
const transcriptModelOptions = {
  openai: ['whisper-1', 'gpt-4o-mini-transcribe', 'gpt-4o-transcribe']
} as const;
const summaryProviderOptions = ['ollama', 'mock-summarizer'] as const;
const summaryModelOptions = {
  ollama: ['qwen3.5:9b', 'qwen3.5:4b', 'llama3.1:8b'],
  'mock-summarizer': ['mock-summarizer-v1']
} as const;

export function SettingsPage() {
  const { t } = useLocale();
  const {
    apiReady,
    apiError,
    saveMessage,
    settings,
    devices,
    localTranscriptionPreflight,
    isSaving,
    updateSettings
  } = useSettings();
  const [draft, setDraft] = useState<Settings>(settings);
  const [pathMessage, setPathMessage] = useState<string | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleTranscriptProviderChange = (
    transcriptProvider: (typeof transcriptProviderOptions)[number]
  ): void => {
    setDraft((current) => ({
      ...current,
      transcriptProvider,
      transcriptProviderMode: transcriptProvider === 'openai' ? 'openai' : 'custom',
      transcriptModel:
        transcriptProvider === 'local-whisper'
          ? 'medium'
          : transcriptModelOptions.openai.includes(current.transcriptModel as never)
            ? current.transcriptModel
            : transcriptModelOptions.openai[0]
    }));
  };

  const handleSummaryProviderChange = (
    summaryProvider: (typeof summaryProviderOptions)[number]
  ): void => {
    const nextModels = summaryModelOptions[summaryProvider];
    setDraft((current) => ({
      ...current,
      summaryProvider,
      summaryProviderMode: summaryProvider === 'mock-summarizer' ? 'mock' : 'custom',
      summaryModel: nextModels.includes(current.summaryModel as never)
        ? current.summaryModel
        : nextModels[0]
    }));
  };

  const openOutputDirectory = async (): Promise<void> => {
    const api = getApi();

    if (!api) {
      setPathMessage('Preload API is unavailable. Cannot open folders.');
      return;
    }

    const result = await api.window.openPath(draft.outputDir);
    setPathMessage(result.ok ? t('pathOpened') : result.error ?? t('pathOpenFailed'));
  };

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-white/10 bg-white/5 p-5">
        <h1 className="text-xl font-semibold text-white">{t('settingsTitle')}</h1>
        <p className="mt-1 text-sm text-slate-300">{t('settingsIntro')}</p>
      </section>

      <div className="space-y-4 rounded-3xl border border-white/10 bg-slate-900/60 p-5">
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
          {isSaving ? t('savingSettings') : t('settingsDraftHint')}
        </div>

        {!apiReady ? (
          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
            {t('settingsApiUnavailable')}
          </div>
        ) : null}

        {apiError ? (
          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
            {apiError}
          </div>
        ) : null}

        {saveMessage ? (
          <div className="rounded-2xl border border-sky-500/20 bg-sky-500/10 px-4 py-3 text-sm text-sky-100">
            {saveMessage}
          </div>
        ) : null}

        {pathMessage ? (
          <div className="rounded-2xl border border-sky-500/20 bg-sky-500/10 px-4 py-3 text-sm text-sky-100">
            {pathMessage}
          </div>
        ) : null}

        <section className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-200">
          <div className="grid gap-2">
            <div className="grid grid-cols-[170px_1fr] gap-3">
              <span className="text-slate-400">{t('pythonExecutable')}</span>
              <span>
                {localTranscriptionPreflight.python.status === 'available'
                  ? `${t('available')} (${localTranscriptionPreflight.python.command})`
                  : t('missing')}
              </span>
            </div>
            <div className="grid grid-cols-[170px_1fr] gap-3">
              <span className="text-slate-400">{t('pythonSource')}</span>
              <span>{localTranscriptionPreflight.python.source ?? t('notResolved')}</span>
            </div>
            <div className="grid grid-cols-[170px_1fr] gap-3">
              <span className="text-slate-400">{t('fasterWhisper')}</span>
              <span>
                {localTranscriptionPreflight.fasterWhisper.status === 'available'
                  ? t('available')
                  : t('missing')}
              </span>
            </div>
            <div className="grid grid-cols-[170px_1fr] gap-3">
              <span className="text-slate-400">{t('localTranscription')}</span>
              <span>
                {localTranscriptionPreflight.localTranscriptionReady ? t('ready') : t('notReady')}
              </span>
            </div>
            <p className="pt-2 text-xs text-slate-400">{localTranscriptionPreflight.message}</p>
            {localTranscriptionPreflight.fasterWhisper.detail ? (
              <p className="text-xs text-amber-200">{localTranscriptionPreflight.fasterWhisper.detail}</p>
            ) : null}
          </div>
        </section>

        <PathSelector
          label={t('outputDirectory')}
          disabled={isSaving}
          openLabel={t('openOutputDirectory')}
          onOpen={() => void openOutputDirectory()}
          value={draft.outputDir}
          onChange={(outputDir) => setDraft((current) => ({ ...current, outputDir }))}
        />

        <label className="block">
          <span className="mb-2 block text-sm text-slate-200">{t('audioCaptureMode')}</span>
          <select
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none ring-0"
            disabled={isSaving}
            value={draft.audioCaptureMode}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                audioCaptureMode: event.target.value as Settings['audioCaptureMode']
              }))
            }
          >
            <option value="microphone_only">{t('captureModeMicrophoneOnly')}</option>
            <option value="system_audio_only">{t('captureModeSystemOnly')}</option>
            <option value="microphone_and_system_audio">
              {t('captureModeMicrophoneAndSystem')}
            </option>
          </select>
        </label>

        <DeviceSelector
          label={t('microphoneDevice')}
          devices={devices.microphones}
          value={draft.microphoneDeviceId}
          onChange={(microphoneDeviceId) =>
            setDraft((current) => ({ ...current, microphoneDeviceId }))
          }
          disabled={isSaving}
        />

        <DeviceSelector
          label={t('systemAudioDevice')}
          devices={devices.systemAudio}
          value={draft.systemAudioDeviceId}
          onChange={(systemAudioDeviceId) =>
            setDraft((current) => ({ ...current, systemAudioDeviceId }))
          }
          disabled={isSaving}
        />

        <label className="block">
          <span className="mb-2 block text-sm text-slate-200">{t('appLanguage')}</span>
          <select
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none ring-0"
            disabled={isSaving}
            value={draft.appLanguage}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                appLanguage: event.target.value as Settings['appLanguage']
              }))
            }
          >
            <option value="en-US">{t('appLanguageEnglish')}</option>
            <option value="zh-CN">{t('appLanguageChinese')}</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-2 block text-sm text-slate-200">{t('transcriptLanguage')}</span>
          <select
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none ring-0"
            value={draft.transcriptLanguage}
            disabled={isSaving}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                transcriptLanguage: event.target.value as Settings['transcriptLanguage']
              }))
            }
          >
            <option value="auto">{t('transcriptLanguageAuto')}</option>
            <option value="zh">{t('transcriptLanguageZh')}</option>
            <option value="en">{t('transcriptLanguageEn')}</option>
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3 text-sm text-slate-200">
          <label className="rounded-2xl border border-white/10 bg-black/20 p-4">
            <input
              checked={draft.autoGenerateTranscript}
              className="mr-2"
              disabled={isSaving}
              type="checkbox"
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  autoGenerateTranscript: event.target.checked
                }))
              }
            />
            {t('autoTranscript')}
          </label>
          <label className="rounded-2xl border border-white/10 bg-black/20 p-4">
            <input
              checked={draft.autoGenerateSummary}
              className="mr-2"
              disabled={isSaving}
              type="checkbox"
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  autoGenerateSummary: event.target.checked
                }))
              }
            />
            {t('autoSummary')}
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-2 block text-sm text-slate-200">{t('transcriptProvider')}</span>
            <select
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white"
              disabled={isSaving}
              value={draft.transcriptProvider}
              onChange={(event) =>
                handleTranscriptProviderChange(
                  event.target.value as (typeof transcriptProviderOptions)[number]
                )
              }
            >
              <option value="local-whisper">{t('providerLocalWhisper')}</option>
              <option value="openai">{t('providerOpenAI')}</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-sm text-slate-200">{t('summaryProvider')}</span>
            <select
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white"
              disabled={isSaving}
              value={draft.summaryProvider}
              onChange={(event) =>
                handleSummaryProviderChange(
                  event.target.value as (typeof summaryProviderOptions)[number]
                )
              }
            >
              <option value="ollama">{t('providerOllama')}</option>
              <option value="mock-summarizer">{t('providerMockSummarizer')}</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-2 block text-sm text-slate-200">{t('transcriptModel')}</span>
            {draft.transcriptProvider === 'local-whisper' ? (
              <div className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-200">
                {t('localWhisperFixedModel')}
              </div>
            ) : (
              <select
                className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white"
                disabled={isSaving}
                value={draft.transcriptModel}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, transcriptModel: event.target.value }))
                }
              >
                {transcriptModelOptions.openai.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            )}
          </label>
          <label className="block">
            <span className="mb-2 block text-sm text-slate-200">{t('summaryModel')}</span>
            <select
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white"
              disabled={isSaving}
              value={draft.summaryModel}
              onChange={(event) =>
                setDraft((current) => ({ ...current, summaryModel: event.target.value }))
              }
            >
              {summaryModelOptions[
                draft.summaryProvider === 'mock-summarizer' ? 'mock-summarizer' : 'ollama'
              ].map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="mb-2 block text-sm text-slate-200">{t('summaryStyle')}</span>
          <select
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white"
            disabled={isSaving}
            value={draft.summaryStyle}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                summaryStyle: event.target.value as Settings['summaryStyle']
              }))
            }
          >
            <option value="developer_spec">{t('summaryStyleDeveloperSpec')}</option>
            <option value="brief">{t('summaryStyleBrief')}</option>
            <option value="detailed">{t('summaryStyleDetailed')}</option>
          </select>
        </label>

        <div className="flex gap-3">
          <button
            className="flex-1 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/10 disabled:opacity-60"
            disabled={isSaving}
            type="button"
            onClick={() => setDraft(settings)}
          >
            {t('resetDraft')}
          </button>
          <button
            className="flex-1 rounded-2xl bg-accent px-4 py-3 text-sm font-medium text-black transition hover:brightness-110 disabled:opacity-60"
            disabled={isSaving}
            type="button"
            onClick={() => void updateSettings(draft)}
          >
            {t('saveSettings')}
          </button>
        </div>
      </div>
    </div>
  );
}
