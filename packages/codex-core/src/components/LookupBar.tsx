import { ArrowLeft, ArrowRight, Hash, Search, X } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { useCodexConfig } from '../context/CodexConfigContext';
import {
  findNearestEntries,
  getTaleEntry,
  searchEntriesById,
  searchTales,
  shouldAutoJump,
} from '../lib/talesLoader';
import type { LookupToolAction } from '../types/config';
import type { TalesDataset } from '../types/tale';

interface LookupBarProps {
  dataset: TalesDataset;
  activeId: string;
  canGoBack: boolean;
  canGoForward: boolean;
  previousId?: string | null;
  autoJumpOnExactMatch: boolean;
  recentIds: string[];
  onBack: () => void;
  onForward: () => void;
  onNavigate: (id: string) => void;
  onOpenToolAction?: (action: LookupToolAction) => void;
}

export function LookupBar({
  dataset,
  activeId,
  canGoBack,
  canGoForward,
  previousId = null,
  autoJumpOnExactMatch,
  recentIds,
  onBack,
  onForward,
  onNavigate,
  onOpenToolAction,
}: LookupBarProps) {
  const {
    normalizeEntryId,
    formatEntryLabel,
    autoJumpMode,
    autoJumpFixedLength = 4,
    quickJumpIds,
    lookupPlaceholder,
    lookupPrefixToggle,
    resolveLookupAction,
  } = useCodexConfig();

  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [searchMode, setSearchMode] = useState<'numeric' | 'text'>('numeric');
  const [prefixActive, setPrefixActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLFormElement>(null);
  const pointerDownInsideRef = useRef(false);
  const blurTimeoutRef = useRef<number | null>(null);

  const isNumeric = searchMode === 'numeric';

  const hasPrefixedEntries = useMemo(() => {
    if (!lookupPrefixToggle) return false;
    const prefixLower = lookupPrefixToggle.prefix.toLowerCase();
    return Object.keys(dataset.entries).some((id) =>
      id.toLowerCase().startsWith(prefixLower),
    );
  }, [dataset.entries, lookupPrefixToggle]);

  useEffect(() => {
    if (!hasPrefixedEntries && prefixActive) {
      setPrefixActive(false);
    }
  }, [hasPrefixedEntries, prefixActive]);

  const effectivePrefix =
    isNumeric && hasPrefixedEntries && prefixActive && lookupPrefixToggle
      ? lookupPrefixToggle.prefix
      : '';
  const effectiveQuery =
    effectivePrefix && query ? `${effectivePrefix}${query}` : query;

  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current !== null) {
        window.clearTimeout(blurTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!focused) return;
    const onDocumentPointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('pointerdown', onDocumentPointerDown);
    return () => document.removeEventListener('pointerdown', onDocumentPointerDown);
  }, [focused]);

  const suggestions = useMemo(() => {
    if (!effectiveQuery.trim()) return [];
    return isNumeric
      ? searchEntriesById(dataset, effectiveQuery, 8, normalizeEntryId)
      : searchTales(dataset, effectiveQuery, 8, normalizeEntryId);
  }, [dataset, effectiveQuery, isNumeric, normalizeEntryId]);

  const toolAction = useMemo(
    () =>
      resolveLookupAction && effectiveQuery.trim()
        ? resolveLookupAction(effectiveQuery.trim(), dataset)
        : null,
    [dataset, effectiveQuery, resolveLookupAction],
  );

  const nearestMatches = useMemo(() => {
    if (!isNumeric || !effectiveQuery || getTaleEntry(dataset, effectiveQuery)) {
      return [];
    }
    if (
      !effectivePrefix &&
      autoJumpMode === 'fixed-length' &&
      query.length !== autoJumpFixedLength
    ) {
      return [];
    }
    if (autoJumpMode !== 'fixed-length' && suggestions.length > 0) {
      return [];
    }
    return findNearestEntries(dataset, effectiveQuery, 3, normalizeEntryId);
  }, [
    autoJumpFixedLength,
    autoJumpMode,
    dataset,
    effectivePrefix,
    effectiveQuery,
    isNumeric,
    normalizeEntryId,
    query.length,
    suggestions.length,
  ]);

  const finishNavigation = (id: string) => {
    pointerDownInsideRef.current = false;
    onNavigate(id);
    setQuery('');
    setFocused(false);
    inputRef.current?.blur();
  };

  const finishToolAction = (action: LookupToolAction) => {
    pointerDownInsideRef.current = false;
    onOpenToolAction?.(action);
    setQuery('');
    setFocused(false);
    inputRef.current?.blur();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = normalizeEntryId(effectiveQuery);
    if (!trimmed) return;

    if (getTaleEntry(dataset, trimmed)) {
      finishNavigation(trimmed);
      return;
    }

    if (toolAction && onOpenToolAction) {
      finishToolAction(toolAction);
      return;
    }

    if (!isNumeric && suggestions.length > 0) {
      finishNavigation(suggestions[0].id);
      return;
    }

    finishNavigation(trimmed);
  };

  const handleFocus = () => {
    if (blurTimeoutRef.current !== null) {
      window.clearTimeout(blurTimeoutRef.current);
      blurTimeoutRef.current = null;
    }
    setFocused(true);
  };

  const handleBlur = (e: FocusEvent<HTMLInputElement>) => {
    const nextTarget = e.relatedTarget as Node | null;
    if (nextTarget && containerRef.current?.contains(nextTarget)) {
      return;
    }
    blurTimeoutRef.current = window.setTimeout(() => {
      if (!pointerDownInsideRef.current) {
        setFocused(false);
      }
      pointerDownInsideRef.current = false;
      blurTimeoutRef.current = null;
    }, 180);
  };

  const handleQueryChange = (rawValue: string) => {
    if (isNumeric) {
      let activePfx = effectivePrefix;
      let remainder = rawValue;
      if (
        hasPrefixedEntries &&
        lookupPrefixToggle &&
        !prefixActive &&
        rawValue.trim().toUpperCase().startsWith(lookupPrefixToggle.prefix.toUpperCase())
      ) {
        setPrefixActive(true);
        activePfx = lookupPrefixToggle.prefix;
        remainder = rawValue.trim().slice(lookupPrefixToggle.prefix.length);
      }
      const nextDigits = remainder.replace(/\D/g, '');
      setQuery(nextDigits);

      const candidateId = activePfx && nextDigits ? `${activePfx}${nextDigits}` : nextDigits;
      if (
        autoJumpOnExactMatch &&
        candidateId &&
        shouldAutoJump(dataset, candidateId, autoJumpMode, autoJumpFixedLength)
      ) {
        finishNavigation(candidateId);
      }
      return;
    }

    setQuery(rawValue);
  };

  const toggleSearchMode = () => {
    const nextMode = searchMode === 'numeric' ? 'text' : 'numeric';
    flushSync(() => {
      setSearchMode(nextMode);
      if (nextMode === 'numeric') {
        setQuery((prev) => prev.replace(/\D/g, ''));
      } else {
        setPrefixActive(false);
      }
    });
    inputRef.current?.focus();
  };

  const togglePrefixMode = () => {
    flushSync(() => {
      setPrefixActive((prev) => !prev);
      setQuery((prev) => prev.replace(/\D/g, ''));
    });
    inputRef.current?.focus();
  };

  const backLabel =
    canGoBack && previousId ? `Go back to ${formatEntryLabel(previousId)}` : 'Go back';

  const hasExactNumericMatch =
    isNumeric && Boolean(effectiveQuery) && Boolean(getTaleEntry(dataset, effectiveQuery));
  const showEmptyQuickPanel = focused && !query.trim();
  const showToolAction = focused && Boolean(toolAction && onOpenToolAction);
  const showSuggestions = focused && query.trim().length > 0 && suggestions.length > 0;
  const showNotFoundInline =
    focused &&
    isNumeric &&
    !showToolAction &&
    suggestions.length === 0 &&
    (autoJumpMode === 'fixed-length' && !effectivePrefix
      ? query.length >= autoJumpFixedLength
      : query.length > 0);
  const showPrefixToggle = isNumeric && hasPrefixedEntries && Boolean(lookupPrefixToggle);

  return (
    <div
      className="safe-sticky-top sticky z-30 border-b px-3 py-2.5 backdrop-blur-md sm:px-5"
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
              aria-label={backLabel}
              title={backLabel}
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

          <form
            ref={containerRef}
            onSubmit={handleSubmit}
            noValidate
            className="relative flex-1"
          >
            {showPrefixToggle && lookupPrefixToggle ? (
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={togglePrefixMode}
                aria-pressed={prefixActive}
                aria-label={
                  lookupPrefixToggle.ariaLabel ??
                  `Toggle ${lookupPrefixToggle.label} prefix`
                }
                title={
                  prefixActive
                    ? `Switch to standard paragraph lookup`
                    : `Switch to ${lookupPrefixToggle.label} lookup`
                }
                className="absolute left-1.5 top-1/2 inline-flex h-7 min-w-8 -translate-y-1/2 items-center justify-center rounded-lg border px-1.5 text-[11px] font-extrabold tracking-wide transition-colors"
                style={{
                  backgroundColor: prefixActive
                    ? 'var(--accent-gold-soft)'
                    : 'var(--bg-elevated)',
                  borderColor: prefixActive
                    ? 'var(--accent-gold)'
                    : 'var(--border-subtle)',
                  color: prefixActive
                    ? 'var(--accent-primary)'
                    : 'var(--text-muted)',
                }}
              >
                {prefixActive ? lookupPrefixToggle.label : '#'}
              </button>
            ) : isNumeric ? (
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
              onChange={(e) => handleQueryChange(e.target.value)}
              onFocus={handleFocus}
              onBlur={handleBlur}
              placeholder={
                isNumeric
                  ? effectivePrefix && lookupPrefixToggle
                    ? lookupPrefixToggle.placeholder
                    : lookupPlaceholder
                  : 'Search text...'
              }
              aria-label={
                isNumeric
                  ? effectivePrefix && lookupPrefixToggle
                    ? `Lookup ${lookupPrefixToggle.placeholder}`
                    : 'Lookup entry number'
                  : 'Search tales by text or title'
              }
              className={`h-10 w-full rounded-xl border text-base outline-none transition-colors ${
                showPrefixToggle ? 'pl-12' : 'pl-9'
              } ${query ? 'pr-20' : 'pr-14'}`}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: focused ? 'var(--accent-gold)' : 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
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
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              Go
            </button>

            {(showEmptyQuickPanel || showToolAction || showSuggestions || showNotFoundInline) && (
              <div
                onPointerDown={() => {
                  pointerDownInsideRef.current = true;
                }}
                className="absolute left-0 right-0 top-11 z-40 max-h-72 overflow-y-auto overscroll-contain rounded-xl border p-2 shadow-lg"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                {showToolAction && toolAction && (
                  <button
                    type="button"
                    onClick={() => finishToolAction(toolAction)}
                    className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-opacity hover:opacity-90 ${
                      showSuggestions ? 'mb-1.5' : ''
                    }`}
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      borderColor: 'var(--accent-gold)',
                    }}
                  >
                    <div className="min-w-0">
                      <span
                        className="font-display font-bold"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        {toolAction.badge}
                      </span>
                      <span
                        className="ml-2 truncate text-xs"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {toolAction.label}
                      </span>
                    </div>
                    <span
                      className="shrink-0 text-xs font-semibold"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      Open →
                    </span>
                  </button>
                )}

                {showEmptyQuickPanel && (
                  <div className="space-y-2.5 p-1">
                    {recentIds.length > 0 && (
                      <div>
                        <p
                          className="mb-1.5 text-[11px] font-bold uppercase tracking-wider"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Recent
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {recentIds.map((id) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => finishNavigation(id)}
                              className="min-h-9 rounded-lg border px-3 py-1.5 text-xs font-bold transition-opacity hover:opacity-85"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--accent-primary)',
                              }}
                            >
                              {formatEntryLabel(id)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {quickJumpIds.length > 0 && (
                      <div>
                        <p
                          className="mb-1.5 text-[11px] font-bold uppercase tracking-wider"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Quick Jump
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {quickJumpIds.map((id) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => finishNavigation(id)}
                              className="min-h-9 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-85"
                              style={{
                                backgroundColor:
                                  activeId === id
                                    ? 'var(--accent-gold-soft)'
                                    : 'var(--bg-elevated)',
                                borderColor:
                                  activeId === id
                                    ? 'var(--accent-gold)'
                                    : 'var(--border-subtle)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              {formatEntryLabel(id)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {showSuggestions && (
                  <ul role="listbox" className="space-y-1">
                    {suggestions.map((entry, idx) => {
                      const isPrimaryExact = idx === 0 && hasExactNumericMatch;
                      return (
                        <li key={entry.id}>
                          <button
                            type="button"
                            onClick={() => finishNavigation(entry.id)}
                            className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:opacity-90"
                            style={{
                              backgroundColor:
                                isPrimaryExact || entry.id === activeId
                                  ? 'var(--accent-gold-soft)'
                                  : 'transparent',
                            }}
                          >
                            <div className="min-w-0">
                              <span
                                className="font-display font-bold"
                                style={{ color: 'var(--accent-primary)' }}
                              >
                                {isPrimaryExact
                                  ? `Jump to ${formatEntryLabel(entry.id)}`
                                  : formatEntryLabel(entry.id)}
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
                            {entry.page > 0 && (
                              <span
                                className="shrink-0 text-xs"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                p. {entry.page}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {showNotFoundInline && (
                  <div className="space-y-2 p-1.5">
                    <p className="text-xs font-semibold" style={{ color: 'var(--danger-text)' }}>
                      No entry {formatEntryLabel(effectiveQuery)} in loaded codex
                    </p>
                    {nearestMatches.length > 0 && (
                      <div>
                        <p
                          className="mb-1 text-[11px] font-medium"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Nearest entries:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {nearestMatches.map((entry) => (
                            <button
                              key={entry.id}
                              type="button"
                              onClick={() => finishNavigation(entry.id)}
                              className="min-h-9 rounded-lg border px-2.5 py-1 text-xs font-bold transition-opacity hover:opacity-85"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                borderColor: 'var(--accent-gold)',
                                color: 'var(--accent-primary)',
                              }}
                            >
                              {formatEntryLabel(entry.id)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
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
              color: isNumeric ? 'var(--text-secondary)' : 'var(--accent-primary)',
            }}
          >
            {isNumeric ? 'ABC' : '123'}
          </button>

          {quickJumpIds.length > 0 && (
            <div className="hidden shrink-0 items-center gap-1 sm:flex">
              {quickJumpIds.map((id) => {
                const rawLabel = formatEntryLabel(id);
                const chipText = rawLabel.startsWith('#') ? rawLabel.slice(1) : rawLabel;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => finishNavigation(id)}
                    className="h-10 rounded-xl border px-3 text-xs font-semibold transition-colors hover:opacity-90"
                    style={{
                      backgroundColor:
                        activeId === id ? 'var(--accent-gold-soft)' : 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {chipText}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
