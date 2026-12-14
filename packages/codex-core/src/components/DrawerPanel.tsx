import { Check, Pencil, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useCodexConfig } from '../context/CodexConfigContext';
import { useModalBehavior } from '../hooks/useModalBehavior';
import {
  RIBBON_COLOR_OPTIONS,
  RIBBON_PALETTES,
  normalizeRibbonColor,
} from '../lib/bookmarks';
import { getTaleEntry } from '../lib/talesLoader';
import type { BookmarkItem, RibbonColor, TalesDataset } from '../types/tale';
import { MiniRibbonIcon } from './CodexOrnaments';

interface DrawerPanelProps {
  mode: 'bookmarks' | 'history' | null;
  items: BookmarkItem[];
  dataset: TalesDataset;
  activeId: string;
  onSelect: (id: string) => void;
  onUpdateNote?: (id: string, note: string) => void;
  onUpdateColor?: (id: string, color: RibbonColor) => void;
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
  onUpdateNote,
  onUpdateColor,
  onRemoveItem,
  onClearAll,
  onClose,
}: DrawerPanelProps) {
  const { formatEntryLabel, bookmarkNotePlaceholder = 'Add note...' } = useCodexConfig();
  useModalBehavior(Boolean(mode), onClose);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    setEditingId(null);
    setDraftNote('');
    setConfirmClear(false);
  }, [mode]);

  useEffect(() => {
    if (!confirmClear) return;
    const timer = window.setTimeout(() => setConfirmClear(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmClear]);

  if (!mode) return null;

  const title = mode === 'bookmarks' ? 'Bookmarks' : 'Reading History';

  const startEdit = (item: BookmarkItem) => {
    setEditingId(item.id);
    setDraftNote(item.note ?? '');
  };

  const commitEdit = (id: string) => {
    onUpdateNote?.(id, draftNote);
    setEditingId(null);
    setDraftNote('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraftNote('');
  };

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    onClearAll?.();
  };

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
          className="safe-drawer-pt flex items-center justify-between border-b px-4 pb-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h2
            className="font-display text-base font-bold tracking-wide"
            style={{ color: 'var(--accent-primary)' }}
          >
            {title}
          </h2>
          <div className="flex items-center gap-2">
            {items.length > 0 && onClearAll && (
              <button
                type="button"
                onClick={handleClearClick}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: confirmClear ? 'var(--accent-primary)' : 'transparent',
                  borderColor: confirmClear ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: confirmClear ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{confirmClear ? 'Confirm Clear?' : 'Clear'}</span>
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

        <div className="flex-1 overflow-y-auto overscroll-contain p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {items.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              {mode === 'bookmarks'
                ? 'No bookmarked passages yet. Tap the bookmark icon on any entry to save it.'
                : 'No entries visited yet.'}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {items.map((item, index) => {
                const entry = getTaleEntry(dataset, item.id);
                const isCurrent = item.id === activeId;
                const isEditing = mode === 'bookmarks' && editingId === item.id;
                return (
                  <li
                    key={`${item.id}-${index}`}
                    className="rounded-xl border p-2.5"
                    style={{
                      backgroundColor: isCurrent
                        ? 'var(--accent-gold-soft)'
                        : 'var(--bg-elevated)',
                      borderColor: isCurrent
                        ? 'var(--accent-gold)'
                        : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(item.id);
                          onClose();
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-2">
                          {mode === 'bookmarks' && (
                            <MiniRibbonIcon color={normalizeRibbonColor(item.color)} />
                          )}
                          <span
                            className="font-display text-sm font-bold"
                            style={{ color: 'var(--accent-primary)' }}
                          >
                            {formatEntryLabel(item.id)}
                          </span>
                          {entry && entry.page > 0 && (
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
                        {mode === 'bookmarks' && item.note && !isEditing && (
                          <p
                            className="mt-0.5 truncate text-xs font-medium"
                            style={{ color: 'var(--accent-primary)' }}
                          >
                            {item.note}
                          </p>
                        )}
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        {mode === 'bookmarks' && onUpdateNote && (
                          <button
                            type="button"
                            onClick={() => (isEditing ? cancelEdit() : startEdit(item))}
                            aria-label={`Edit note for bookmark ${item.id}`}
                            title={item.note ? 'Edit quest note' : 'Add quest note'}
                            className="rounded-lg p-1.5 transition-opacity hover:opacity-80"
                            style={{
                              color: item.note
                                ? 'var(--accent-primary)'
                                : 'var(--text-muted)',
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {onRemoveItem && (
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label={
                              mode === 'bookmarks'
                                ? `Remove bookmark ${item.id}`
                                : `Remove ${item.id} from history`
                            }
                            title={
                              mode === 'bookmarks'
                                ? `Remove bookmark ${item.id}`
                                : `Remove ${item.id} from history`
                            }
                            className="rounded-lg p-1.5 transition-opacity hover:opacity-80"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing && (
                      <div className="mt-2 space-y-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={draftNote}
                            onChange={(e) => setDraftNote(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                commitEdit(item.id);
                              } else if (e.key === 'Escape') {
                                e.nativeEvent.stopPropagation();
                                cancelEdit();
                              }
                            }}
                            maxLength={60}
                            autoFocus
                            placeholder={bookmarkNotePlaceholder}
                            aria-label={`Bookmark note for ${item.id}`}
                            className="h-9 min-w-0 flex-1 rounded-lg border px-2.5 text-base outline-none sm:text-sm"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--accent-gold)',
                              color: 'var(--text-primary)',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => commitEdit(item.id)}
                            aria-label="Save note"
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                            style={{ backgroundColor: 'var(--accent-primary)' }}
                          >
                            <Check className="h-4 w-4" />
                          </button>
                        </div>

                        {onUpdateColor && (
                          <div className="flex items-center gap-1.5">
                            <span
                              className="text-[11px] font-medium"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              Ribbon:
                            </span>
                            <div
                              className="flex flex-1 gap-1"
                              role="group"
                              aria-label={`Ribbon color for ${item.id}`}
                            >
                              {RIBBON_COLOR_OPTIONS.map((colorKey) => {
                                const palette = RIBBON_PALETTES[colorKey];
                                const activeColor =
                                  normalizeRibbonColor(item.color) === colorKey;
                                return (
                                  <button
                                    key={colorKey}
                                    type="button"
                                    aria-pressed={activeColor}
                                    onClick={() => onUpdateColor(item.id, colorKey)}
                                    className="flex-1 rounded-md border px-1.5 py-1 text-[11px] font-bold transition-opacity hover:opacity-90"
                                    style={{
                                      backgroundColor: palette.main,
                                      borderColor: activeColor
                                        ? 'var(--accent-gold)'
                                        : 'transparent',
                                      color: colorKey === 'gold' ? '#1e1a16' : '#ffffff',
                                      boxShadow: activeColor
                                        ? '0 0 0 1px var(--accent-gold)'
                                        : 'none',
                                    }}
                                  >
                                    {palette.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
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
