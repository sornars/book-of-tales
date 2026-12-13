import { Bookmark, Database, History, Moon, Sun, Type } from 'lucide-react';
import type { CodexOrigin } from '../lib/talesLoader';
import type { FontScale, TalesDataset, ThemeMode } from '../types/tale';

interface HeaderBarProps {
  dataset: TalesDataset;
  codexOrigin: CodexOrigin;
  theme: ThemeMode;
  onToggleTheme: () => void;
  fontScale: FontScale;
  onCycleFontScale: () => void;
  bookmarkCount: number;
  historyCount: number;
  onOpenBookmarks: () => void;
  onOpenHistory: () => void;
  onOpenCodexManager: () => void;
}

const FONT_LABELS: Record<FontScale, string> = {
  sm: 'A-',
  md: 'A',
  lg: 'A+',
};

export function HeaderBar({
  dataset,
  codexOrigin,
  theme,
  onToggleTheme,
  fontScale,
  onCycleFontScale,
  bookmarkCount,
  historyCount,
  onOpenBookmarks,
  onOpenHistory,
  onOpenCodexManager,
}: HeaderBarProps) {
  const isFull = codexOrigin !== 'sample' || dataset.meta.source === 'extracted';
  const originLabel =
    codexOrigin === 'indexeddb'
      ? `Imported · ${dataset.meta.entryCount}`
      : codexOrigin === 'local-file'
        ? `Local Codex · ${dataset.meta.entryCount}`
        : `Sample Codex · ${dataset.meta.entryCount}`;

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
            <button
              type="button"
              onClick={onOpenCodexManager}
              title="Manage or import local tales.json"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-opacity hover:opacity-85"
              style={{
                backgroundColor: isFull ? 'var(--accent-gold-soft)' : 'var(--bg-elevated)',
                borderColor: isFull ? 'var(--accent-gold)' : 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Database className="h-3 w-3" />
              <span>{originLabel}</span>
            </button>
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
