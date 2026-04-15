import type { CSSProperties, PropsWithChildren } from 'react';
import type { AppPage } from '../types/ui';

type NavigationItem = {
  id: Exclude<AppPage, 'sessionDetail'>;
  label: string;
};

type FloatingPanelProps = PropsWithChildren<{
  currentPage: AppPage;
  navigation: NavigationItem[];
  onNavigate: (page: AppPage) => void;
  titleLabel: string;
}>;

export function FloatingPanel({
  children,
  currentPage,
  navigation,
  onNavigate,
  titleLabel
}: FloatingPanelProps) {
  const dragStyle: CSSProperties = { WebkitAppRegion: 'drag' } as CSSProperties;
  const noDragStyle: CSSProperties = { WebkitAppRegion: 'no-drag' } as CSSProperties;
  const windowControlsReady = Boolean(window.api?.window);
  const clearSelection = (): void => {
    window.getSelection()?.removeAllRanges();
  };

  return (
    <div className="h-screen overflow-hidden bg-transparent text-white">
      <div className="mx-auto flex h-full max-w-md flex-col overflow-hidden border-2 border-white/12 bg-[linear-gradient(180deg,rgba(31,46,74,0.96),rgba(19,29,48,0.96)_55%,rgba(14,22,38,0.98))] shadow-[0_0_80px_-20px_rgba(0,0,0,1)] backdrop-blur-2xl">
        <div className="shrink-0 bg-[linear-gradient(180deg,rgba(28,40,65,0.78),rgba(18,28,45,0.38))]">
          <div className="select-none" style={dragStyle} onMouseDown={clearSelection}>
            <div className="px-5 pt-4 pb-3">
              <div className="flex min-h-[3.5rem] items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] uppercase tracking-[0.28em] text-slate-500">{titleLabel}</p>
                  <h1 className="truncate pt-1 text-lg font-semibold text-white">meeting-coder</h1>
                </div>

                <div className="flex items-center gap-2 pl-3" style={noDragStyle}>
                  <div className="mr-1 h-2.5 w-2.5 rounded-full bg-accent shadow-[0_0_12px_rgba(22,163,74,0.75)]" />
                  <button
                    aria-label="Minimize window"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={!windowControlsReady}
                    type="button"
                    onClick={() => void window.api.window.minimize()}
                  >
                    _
                  </button>
                  <button
                    aria-label="Close window"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/10 text-sm font-semibold text-red-200 transition hover:bg-red-500/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={!windowControlsReady}
                    type="button"
                    onClick={() => void window.api.window.close()}
                  >
                    X
                  </button>
                </div>
              </div>
            </div>
          </div>

          <nav className="px-5 pb-3 pt-1" style={noDragStyle} onMouseDown={clearSelection}>
            <div
              className="grid rounded-2xl bg-black/18 p-1.5"
              style={{
                gridTemplateColumns: `repeat(${navigation.length}, minmax(0, 1fr))`
              }}
            >
              {navigation.map((item) => (
                <button
                  key={item.id}
                    className={`rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200 ${
                    currentPage === item.id
                      ? 'bg-white text-slate-950 shadow-[0_8px_20px_rgba(15,23,42,0.18)]'
                      : 'bg-transparent text-slate-400 hover:text-white'
                  }`}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </nav>
        </div>

        <main className="min-h-0 flex-1 overflow-y-auto px-5 py-3">{children}</main>
      </div>
    </div>
  );
}
