import { ArrowLeft, ArrowRight, Hash, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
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
}

export function LookupBar({
  dataset,
  activeId,
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  onNavigate,
}: LookupBarProps) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [searchMode, setSearchMode] = useState<'numeric' | 'text'>('numeric');
  const inputRef = useRef<HTMLInputElement>(null);
  const blurTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current !== null) {
        window.clearTimeout(blurTimeoutRef.current);
      }
    };
  }, []);

  const suggestions = useMemo(() => {
    if (!query.trim()) return [];
    return searchTales(dataset, query, 8);
  }, [dataset, query]);

  const finishNavigation = (id: string) => {
    onNavigate(id);
    setQuery('');
    setFocused(false);
    inputRef.current?.blur();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = normalizeEntryId(query);
    if (!trimmed) return;

    if (getTaleEntry(dataset, trimmed)) {
      finishNavigation(trimmed);
      return;
    }

    if (suggestions.length > 0 && !/^\d{3,4}$/.test(trimmed)) {
      finishNavigation(suggestions[0].id);
      return;
    }

    finishNavigation(trimmed);
  };

  const quickJump = (id: string) => {
    finishNavigation(id);
  };

  const handleFocus = () => {
    if (blurTimeoutRef.current !== null) {
      window.clearTimeout(blurTimeoutRef.current);
      blurTimeoutRef.current = null;
    }
    setFocused(true);
  };

  const handleBlur = () => {
    blurTimeoutRef.current = window.setTimeout(() => {
      setFocused(false);
      blurTimeoutRef.current = null;
    }, 150);
  };

  const toggleSearchMode = () => {
    const nextMode = searchMode === 'numeric' ? 'text' : 'numeric';
    flushSync(() => {
      setSearchMode(nextMode);
      if (nextMode === 'numeric') {
        setQuery((prev) => prev.replace(/\D/g, ''));
      }
    });
    inputRef.current?.focus();
  };

  const isNumeric = searchMode === 'numeric';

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

          <form onSubmit={handleSubmit} noValidate className="relative flex-1">
            {isNumeric ? (
              <Hash
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
            ) : (
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
            )}
            <input
              key={searchMode}
              ref={inputRef}
              type="text"
              inputMode={isNumeric ? 'numeric' : 'search'}
              pattern={isNumeric ? '[0-9]*' : undefined}
              enterKeyHint={isNumeric ? 'go' : 'search'}
              autoComplete="off"
              autoCorrect={isNumeric ? 'off' : undefined}
              spellCheck={isNumeric ? false : undefined}
              value={query}
              onChange={(e) =>
                setQuery(isNumeric ? e.target.value.replace(/\D/g, '') : e.target.value)
              }
              onFocus={handleFocus}
              onBlur={handleBlur}
              placeholder={isNumeric ? 'Entry # (1035)' : 'Search text...'}
              aria-label={isNumeric ? 'Lookup entry number' : 'Search tales by text or title'}
              className={`h-10 w-full rounded-xl border pl-9 text-base outline-none transition-colors ${
                query ? 'pr-20' : 'pr-14'
              }`}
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
            onClick={toggleSearchMode}
            aria-label={isNumeric ? 'Switch to text search' : 'Switch to numeric entry lookup'}
            title={isNumeric ? 'Switch to text search' : 'Switch to numeric entry lookup'}
            className="inline-flex h-10 min-w-11 shrink-0 items-center justify-center rounded-xl border px-2.5 text-xs font-bold tracking-wide transition-colors hover:opacity-90"
            style={{
              backgroundColor: isNumeric ? 'var(--bg-surface)' : 'var(--accent-gold-soft)',
              borderColor: isNumeric ? 'var(--border-subtle)' : 'var(--accent-gold)',
              color: isNumeric ? 'var(--text-secondary)' : 'var(--accent-crimson)',
            }}
          >
            {isNumeric ? 'ABC' : '123'}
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
