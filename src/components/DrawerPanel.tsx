import { Trash2, X } from 'lucide-react';
import { getTaleEntry } from '../lib/talesLoader';
import type { TalesDataset } from '../types/tale';

interface DrawerPanelProps {
  mode: 'bookmarks' | 'history' | null;
  items: string[];
  dataset: TalesDataset;
  activeId: string;
  onSelect: (id: string) => void;
  onRemoveItem?: (id: string) => void;
  onClearAll?: () => void;
  onClose: () => void;
}

export function DrawerPanel({
  mode,
  items,
  dataset,
  activeId,
  onSelect,
  onRemoveItem,
  onClearAll,
  onClose,
}: DrawerPanelProps) {
  if (!mode) return null;

  const title = mode === 'bookmarks' ? 'Bookmarks' : 'Reading History';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-sm flex-col border-l shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h2
            className="font-display text-base font-bold tracking-wide"
            style={{ color: 'var(--accent-crimson)' }}
          >
            {title}
          </h2>
          <div className="flex items-center gap-2">
            {items.length > 0 && onClearAll && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {items.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              {mode === 'bookmarks'
                ? 'No bookmarked passages yet. Tap the bookmark icon on any entry to save it.'
                : 'No entries visited yet.'}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {items.map((id, index) => {
                const entry = getTaleEntry(dataset, id);
                const isCurrent = id === activeId;
                return (
                  <li
                    key={`${id}-${index}`}
                    className="flex items-center justify-between gap-2 rounded-xl border p-2.5"
                    style={{
                      backgroundColor: isCurrent
                        ? 'var(--accent-gold-soft)'
                        : 'var(--bg-elevated)',
                      borderColor: isCurrent
                        ? 'var(--accent-gold)'
                        : 'var(--border-subtle)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(id);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="font-display text-sm font-bold"
                          style={{ color: 'var(--accent-crimson)' }}
                        >
                          {id === 'epilogue' ? 'Epilogue' : `#${id}`}
                        </span>
                        {entry && (
                          <span
                            className="text-xs"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            p. {entry.page}
                          </span>
                        )}
                      </div>
                      {entry?.title && (
                        <p
                          className="truncate text-xs"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {entry.title}
                        </p>
                      )}
                    </button>

                    {onRemoveItem && (
                      <button
                        type="button"
                        onClick={() => onRemoveItem(id)}
                        aria-label={
                          mode === 'bookmarks'
                            ? `Remove bookmark ${id}`
                            : `Remove ${id} from history`
                        }
                        title={
                          mode === 'bookmarks'
                            ? `Remove bookmark ${id}`
                            : `Remove ${id} from history`
                        }
                        className="rounded-lg p-1.5 transition-opacity hover:opacity-80"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
