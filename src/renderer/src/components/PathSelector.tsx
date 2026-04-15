type PathSelectorProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onOpen?: () => void;
  openLabel?: string;
  disabled?: boolean;
};

export function PathSelector({
  label,
  value,
  onChange,
  onOpen,
  openLabel = 'Open Folder',
  disabled = false
}: PathSelectorProps) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-slate-200">{label}</span>
      <div className="flex gap-3">
        <input
          className="flex-1 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none ring-0"
          disabled={disabled}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        {onOpen ? (
          <button
            className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white transition hover:bg-white/10 disabled:opacity-60"
            disabled={disabled}
            type="button"
            onClick={onOpen}
          >
            {openLabel}
          </button>
        ) : null}
      </div>
    </label>
  );
}
