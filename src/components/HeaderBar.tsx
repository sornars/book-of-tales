import { Bookmark, History, Moon, Sun, Type } from 'lucide-react';
import type { FontScale, TalesDataset, ThemeMode } from '../types/tale';

interface HeaderBarProps {
  dataset: TalesDataset;
  theme: ThemeMode;
  onToggleTheme: () => void;
  fontScale: FontScale;
  onCycleFontScale: () => void;
  bookmarkCount: number;
  historyCount: number;
  onOpenBookmarks: () => void;
  onOpenHistory: () => void;
}

const FONT_LABELS: Record<FontScale, string> = {
  sm: 'A-',
  md: 'A',
  lg: 'A+',
};

export function HeaderBar({
  dataset,
  theme,
  onToggleTheme,
  fontScale,
  onCycleFontScale,
  bookmarkCount,
  historyCount,
  onOpenBookmarks,
  onOpenHistory,
}: HeaderBarProps) {
  const isFull = dataset.meta.source === 'extracted';

  return (
    <header
      className="border-b px-3 py-2.5 sm:px-5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1
              className="font-display truncate text-base font-bold tracking-wide sm:text-lg"
              style={{ color: 'var(--accent-crimson)' }}
            >
              Future King
            </h1>
            <span
              className="inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor: isFull ? 'var(--accent-gold-soft)' : 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              title={dataset.meta.title}
            >
              {isFull
                ? `Full Codex · ${dataset.meta.entryCount}`
                : `Sample Codex · ${dataset.meta.entryCount}`}
            </span>
          </div>
          <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
            Book of Tales Companion
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={onCycleFontScale}
            aria-label={`Change reading font size (current ${FONT_LABELS[fontScale]})`}
            title={`Text size: ${FONT_LABELS[fontScale]}`}
            className="inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Type className="h-3.5 w-3.5" />
            <span>{FONT_LABELS[fontScale]}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'parchment'
                ? 'Switch to Candlelight dark theme'
                : 'Switch to Parchment light theme'
            }
            title={theme === 'parchment' ? 'Candlelight Mode' : 'Parchment Mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {theme === 'parchment' ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBookmarks}
            aria-label="Open bookmarks"
            title="Bookmarks"
            className="relative inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Bookmark className="h-4 w-4" />
            {bookmarkCount > 0 && (
              <span
                className="rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"
                style={{ backgroundColor: 'var(--accent-crimson)' }}
              >
                {bookmarkCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            aria-label="Open navigation history"
            title="History"
            className="relative inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <History className="h-4 w-4" />
            {historyCount > 0 && (
              <span
                className="rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  color: 'var(--text-primary)',
                }}
              >
                {historyCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
