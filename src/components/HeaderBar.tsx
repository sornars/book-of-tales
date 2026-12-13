import { Bookmark, Database, History, Settings } from 'lucide-react';
import type { CodexOrigin } from '../lib/talesLoader';
import type { TalesDataset } from '../types/tale';

interface HeaderBarProps {
  dataset: TalesDataset;
  codexOrigin: CodexOrigin;
  skillAssistEnabled: boolean;
  wakeLockActive: boolean;
  bookmarkCount: number;
  historyCount: number;
  onOpenBookmarks: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onOpenCodexManager: () => void;
}

export function HeaderBar({
  dataset,
  codexOrigin,
  skillAssistEnabled,
  wakeLockActive,
  bookmarkCount,
  historyCount,
  onOpenBookmarks,
  onOpenHistory,
  onOpenSettings,
  onOpenCodexManager,
}: HeaderBarProps) {
  const isFull = codexOrigin !== 'sample' || dataset.meta.source === 'extracted';
  const originLabel =
    codexOrigin === 'indexeddb'
      ? `Imported · ${dataset.meta.entryCount}`
      : codexOrigin === 'local-file'
        ? `Local Codex · ${dataset.meta.entryCount}`
        : `Sample Codex · ${dataset.meta.entryCount}`;

  const hasActiveHelper = skillAssistEnabled || wakeLockActive;

  return (
    <header
      className="codex-leather-header border-b-2 px-3 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:px-5"
      style={{ borderColor: 'var(--accent-gold)' }}
    >
      <div className="mx-auto flex max-w-3xl flex-nowrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h1
            className="font-display truncate text-[17px] font-bold uppercase tracking-[0.06em] sm:text-lg"
            style={{
              color: 'var(--text-leather)',
              textShadow: '0 1px 0 rgba(0, 0, 0, 0.35)',
            }}
          >
            Future King
          </h1>
          <div className="mt-0.5 flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCodexManager}
              title="Manage or import local tales.json"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-opacity hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-leather-btn)',
                borderColor: isFull
                  ? 'var(--accent-gold)'
                  : 'var(--border-leather-btn)',
                color: 'var(--text-leather)',
              }}
            >
              <Database className="h-3 w-3" />
              <span>{originLabel}</span>
            </button>
            <span
              className="hidden truncate text-xs sm:inline"
              style={{ color: 'var(--text-leather-muted)' }}
            >
              Book of Tales Companion
            </span>
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenBookmarks}
            aria-label="Open bookmarks"
            title="Bookmarks"
            className="relative inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-leather-btn)',
              borderColor: 'var(--border-leather-btn)',
              color: 'var(--text-leather)',
            }}
          >
            <Bookmark className="h-4 w-4" />
            {bookmarkCount > 0 && (
              <span
                className="rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none"
                style={{
                  backgroundColor: 'var(--accent-gold)',
                  color: '#1e1a16',
                }}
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
            className="relative inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-leather-btn)',
              borderColor: 'var(--border-leather-btn)',
              color: 'var(--text-leather)',
            }}
          >
            <History className="h-4 w-4" />
            {historyCount > 0 && (
              <span
                className="rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none"
                style={{
                  backgroundColor: 'rgba(243, 215, 137, 0.22)',
                  color: 'var(--text-leather)',
                }}
              >
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open reader and table settings"
            title="Settings"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-opacity hover:opacity-90"
            style={{
              backgroundColor: hasActiveHelper
                ? 'rgba(196, 154, 69, 0.28)'
                : 'var(--bg-leather-btn)',
              borderColor: hasActiveHelper
                ? 'var(--accent-gold)'
                : 'var(--border-leather-btn)',
              color: 'var(--text-leather)',
            }}
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
