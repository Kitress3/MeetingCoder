import { useLocale } from '../hooks/useLocale';
import type { AudioDevice } from '@shared/types/settings';

type DeviceSelectorProps = {
  label: string;
  devices: AudioDevice[];
  value?: string | null;
  onChange?: (value: string | null) => void;
  disabled?: boolean;
};

export function DeviceSelector({
  label,
  devices,
  value,
  onChange,
  disabled
}: DeviceSelectorProps) {
  const { t } = useLocale();

  return (
    <section className="rounded-3xl border border-white/10 bg-slate-900/60 p-5">
      <h2 className="text-sm uppercase tracking-[0.2em] text-white/50">{label}</h2>
      {onChange ? (
        <>
          <select
            className="mt-3 w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-200"
            disabled={disabled}
            value={value ?? ''}
            onChange={(event) => onChange(event.target.value || null)}
          >
            <option value="">{t('useSystemDefault')}</option>
            {devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.label}
                {!device.isAvailable ? ' (unavailable)' : ''}
                {device.isDefault ? ' [default]' : ''}
              </option>
            ))}
          </select>
          {devices.length === 0 ? (
            <p className="mt-3 text-sm text-slate-400">{t('noDevices')}</p>
          ) : null}
        </>
      ) : (
        <ul className="mt-3 space-y-2">
          {devices.map((device) => (
            <li
              key={device.id}
              className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-200"
            >
              {device.label}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
