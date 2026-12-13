import { ArrowLeft, ArrowRight, Grid3x3, Search, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { getTaleEntry, normalizeEntryId, searchTales } from '../lib/talesLoader';
import type { TalesDataset } from '../types/tale';

interface LookupBarProps {
  dataset: TalesDataset;
  activeId: string;
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onNavigate: (id: string) => void;
  onOpenNumpad: () => void;
}

export function LookupBar({
  dataset,
  activeId,
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  onNavigate,
  onOpenNumpad,
}: LookupBarProps) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const suggestions = useMemo(() => {
    if (!query.trim()) return [];
    return searchTales(dataset, query, 8);
  }, [dataset, query]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = normalizeEntryId(query);
    if (!trimmed) return;

    if (getTaleEntry(dataset, trimmed)) {
      onNavigate(trimmed);
      setQuery('');
      setFocused(false);
      return;
    }

    if (suggestions.length > 0 && !/^\d{3,4}$/.test(trimmed)) {
      onNavigate(suggestions[0].id);
      setQuery('');
      setFocused(false);
      return;
    }

    onNavigate(trimmed);
    setQuery('');
    setFocused(false);
  };

  const quickJump = (id: string) => {
    onNavigate(id);
    setQuery('');
    setFocused(false);
  };

  return (
    <div
      className="sticky top-0 z-30 border-b px-3 py-2.5 backdrop-blur-md sm:px-5"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-page) 92%, transparent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center gap-2">
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onBack}
              disabled={!canGoBack}
              aria-label="Go back"
              title="Back"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-opacity disabled:opacity-35"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onForward}
              disabled={!canGoForward}
              aria-label="Go forward"
              title="Forward"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-opacity disabled:opacity-35"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              inputMode="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => {
                setTimeout(() => setFocused(false), 150);
              }}
              placeholder="Jump to entry # (e.g. 1035) or keyword..."
              aria-label="Lookup entry number or keyword"
              className="h-10 w-full rounded-xl border pl-9 pr-20 text-sm outline-none transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: focused ? 'var(--accent-gold)' : 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-14 top-1/2 -translate-y-1/2 rounded-md p-1"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent-crimson)' }}
            >
              Go
            </button>

            {focused && suggestions.length > 0 && (
              <ul
                role="listbox"
                className="absolute left-0 right-0 top-11 z-40 max-h-72 overflow-y-auto rounded-xl border p-1.5 shadow-lg"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                {suggestions.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        quickJump(entry.id);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:opacity-90"
                      style={{
                        backgroundColor:
                          entry.id === activeId
                            ? 'var(--accent-gold-soft)'
                            : 'transparent',
                      }}
                    >
                      <div className="min-w-0">
                        <span
                          className="font-display font-bold"
                          style={{ color: 'var(--accent-crimson)' }}
                        >
                          {entry.id === 'epilogue' ? 'Epilogue' : `#${entry.id}`}
                        </span>
                        {entry.title && (
                          <span
                            className="ml-2 truncate text-xs"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {entry.title}
                          </span>
                        )}
                      </div>
                      <span
                        className="shrink-0 text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        p. {entry.page}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>

          <button
            type="button"
            onClick={onOpenNumpad}
            aria-label="Open 4-digit entry keypad"
            title="Number Keypad"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent-gold)',
              color: 'var(--accent-crimson)',
            }}
          >
            <Grid3x3 className="h-4 w-4" />
          </button>

          <div className="hidden shrink-0 items-center gap-1 sm:flex">
            <button
              type="button"
              onClick={() => quickJump('1000')}
              className="h-10 rounded-xl border px-3 text-xs font-semibold transition-colors hover:opacity-90"
              style={{
                backgroundColor:
                  activeId === '1000' ? 'var(--accent-gold-soft)' : 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              1000
            </button>
            <button
              type="button"
              onClick={() => quickJump('epilogue')}
              className="h-10 rounded-xl border px-3 text-xs font-semibold transition-colors hover:opacity-90"
              style={{
                backgroundColor:
                  activeId === 'epilogue'
                    ? 'var(--accent-gold-soft)'
                    : 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              Epilogue
            </button>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-1.5 sm:hidden">
          <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            Quick jump:
          </span>
          <button
            type="button"
            onClick={() => quickJump('1000')}
            className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
            style={{
              backgroundColor:
                activeId === '1000' ? 'var(--accent-gold-soft)' : 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            1000
          </button>
          <button
            type="button"
            onClick={() => quickJump('epilogue')}
            className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
            style={{
              backgroundColor:
                activeId === 'epilogue'
                  ? 'var(--accent-gold-soft)'
                  : 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            Epilogue
          </button>
        </div>
      </div>
    </div>
  );
}
