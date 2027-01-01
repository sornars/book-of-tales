import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import {
  useModalBehavior,
  type ExtraHeaderToolRenderProps,
} from '@book-of-tales/core';
import { RULES_2009 } from '../data/rules2009';
import {
  extractAnniversary40,
  hasAnniversary40RulesReference,
  type Anniversary40Rules,
  type Anniversary40StatusCard,
} from '../lib/anniversary40';

type TabId = 'changes' | 'status' | 'base';

const ROLL_LINE_RE = /^(\d+(?:[–\-]\d+)?\s*:)\s*(.+)$/;
const INLINE_TOKEN_RE = /(\*\*[^*]+\*\*|\*[^*]+\*|\b\d{3,4}\b)/g;

function renderInlineText(
  text: string,
  availableEntries: Record<string, unknown>,
  onJump: (id: string) => void,
  keyPrefix: string,
): ReactNode[] {
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let tokenIndex = 0;
  INLINE_TOKEN_RE.lastIndex = 0;

  for (
    let match = INLINE_TOKEN_RE.exec(text);
    match !== null;
    match = INLINE_TOKEN_RE.exec(text)
  ) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${tokenIndex++}`;

    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      const inner = token.slice(2, -2);
      parts.push(
        <strong key={key} style={{ color: 'var(--text-primary)' }}>
          {renderInlineText(inner, availableEntries, onJump, key)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      const inner = token.slice(1, -1);
      parts.push(
        <em key={key}>
          {renderInlineText(inner, availableEntries, onJump, key)}
        </em>,
      );
    } else if (
      /^\d{3,4}$/.test(token) &&
      Object.prototype.hasOwnProperty.call(availableEntries, token)
    ) {
      parts.push(
        <button
          key={key}
          type="button"
          onClick={() => onJump(token)}
          className="font-display inline-flex items-baseline rounded border px-1.5 py-0 text-[0.9em] font-bold leading-snug transition-opacity hover:opacity-80"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--accent-gold)',
            color: 'var(--accent-primary)',
          }}
        >
          {token}
        </button>,
      );
    } else {
      parts.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function cardHasParagraphLink(
  card: Anniversary40StatusCard,
  availableEntries: Record<string, unknown>,
): boolean {
  const allLines = [card.flavor, ...card.effect, ...card.toLose];
  for (const line of allLines) {
    const matches = line.match(/\b\d{3,4}\b/g);
    if (!matches) continue;
    if (matches.some((m) => Object.prototype.hasOwnProperty.call(availableEntries, m))) {
      return true;
    }
  }
  return false;
}

function StatusLines({
  lines,
  availableEntries,
  onJump,
  keyPrefix,
}: {
  lines: string[];
  availableEntries: Record<string, unknown>;
  onJump: (id: string) => void;
  keyPrefix: string;
}) {
  const blocks: ReactNode[] = [];
  let rollBuf: Array<{ range: string; desc: string }> = [];

  const flushRolls = (idx: number) => {
    if (rollBuf.length === 0) return;
    const rows = rollBuf;
    rollBuf = [];
    blocks.push(
      <div
        key={`${keyPrefix}-rolls-${idx}`}
        className="space-y-1.5 rounded-lg border px-3 py-2"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {rows.map((row, rIdx) => (
          <div
            key={`${keyPrefix}-r-${idx}-${rIdx}`}
            className="grid grid-cols-[3.5rem_1fr] items-baseline gap-2 text-xs leading-relaxed"
          >
            <span
              className="font-display font-bold tabular-nums"
              style={{ color: 'var(--accent-primary)' }}
            >
              {row.range}
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>
              {renderInlineText(
                row.desc,
                availableEntries,
                onJump,
                `${keyPrefix}-rd-${idx}-${rIdx}`,
              )}
            </span>
          </div>
        ))}
      </div>,
    );
  };

  lines.forEach((line, idx) => {
    const m = ROLL_LINE_RE.exec(line.trim());
    if (m) {
      rollBuf.push({ range: m[1], desc: m[2] });
    } else {
      flushRolls(idx);
      blocks.push(
        <p
          key={`${keyPrefix}-p-${idx}`}
          className="text-xs leading-relaxed"
          style={{ color: 'var(--text-secondary)' }}
        >
          {renderInlineText(line, availableEntries, onJump, `${keyPrefix}-pt-${idx}`)}
        </p>,
      );
    }
  });
  flushRolls(lines.length);

  return <div className="space-y-2">{blocks}</div>;
}

function RulesSectionList({
  rules,
  footer,
}: {
  rules: Anniversary40Rules;
  footer?: ReactNode;
}) {
  return (
    <div className="space-y-3.5">
      {rules.intro && (
        <p
          className="text-sm leading-relaxed"
          style={{ color: 'var(--text-secondary)' }}
        >
          {rules.intro}
        </p>
      )}

      {rules.goldenRule && (
        <div
          className="flex items-start gap-2.5 rounded-xl border px-3.5 py-3"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--accent-gold)',
          }}
        >
          <Sparkles
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{ color: 'var(--accent-primary)' }}
          />
          <p
            className="text-xs font-semibold leading-relaxed sm:text-sm"
            style={{ color: 'var(--text-primary)' }}
          >
            {rules.goldenRule}
          </p>
        </div>
      )}

      {rules.sections.map((section) => (
        <section
          key={section.heading}
          className="rounded-xl border px-4 py-3.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <h3
            className="font-display text-sm font-bold"
            style={{ color: 'var(--accent-primary)' }}
          >
            {section.heading}
          </h3>
          <div className="mt-2 space-y-2">
            {section.body.map((para, idx) => (
              <p
                key={`${section.heading}-${idx}`}
                className="text-xs leading-relaxed sm:text-[13px]"
                style={{ color: 'var(--text-secondary)' }}
              >
                {para}
              </p>
            ))}
          </div>
          {section.table && section.table.headers.length > 0 && (
            <div
              className="mt-3 overflow-hidden rounded-lg border"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {section.table.headers.map((header) => (
                      <th
                        key={header}
                        className="font-display px-3 py-2 text-left font-bold uppercase tracking-wider"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.table.rows.map((row, rIdx) => (
                    <tr
                      key={`${section.heading}-row-${rIdx}`}
                      className="border-t"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {row.map((cell, cIdx) => (
                        <td
                          key={`${section.heading}-cell-${rIdx}-${cIdx}`}
                          className="px-3 py-1.5 font-semibold tabular-nums"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}

      {footer}
    </div>
  );
}

export function RulesReferenceModal({
  dataset,
  enabledDatasetToggles,
  onNavigate,
  onClose,
}: ExtraHeaderToolRenderProps) {
  useModalBehavior(true, onClose);

  const anniversaryActive = Boolean(enabledDatasetToggles?.anniversary40);
  const anniv = useMemo(() => extractAnniversary40(dataset), [dataset]);
  const hasAnnivPackLoaded = useMemo(
    () => hasAnniversary40RulesReference(dataset),
    [dataset],
  );
  const hasAnnivRules =
    anniversaryActive && Boolean(anniv?.rules && anniv.rules.sections.length > 0);
  const statusCards = anniversaryActive ? (anniv?.statusCards ?? []) : [];
  const hasAnnivStatuses = statusCards.length > 0;
  const showTabs = anniversaryActive && (hasAnnivRules || hasAnnivStatuses);

  const defaultTab: TabId = hasAnnivRules
    ? 'changes'
    : hasAnnivStatuses
      ? 'status'
      : 'base';
  const [activeTab, setActiveTab] = useState<TabId>(defaultTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedNames, setExpandedNames] = useState<Set<string>>(() => new Set());

  const currentTab: TabId = !showTabs
    ? 'base'
    : activeTab === 'changes' && !hasAnnivRules
      ? defaultTab
      : activeTab === 'status' && !hasAnnivStatuses
        ? defaultTab
        : activeTab;

  const filteredStatusCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return statusCards;
    return statusCards.filter((card) => {
      if (card.name.toLowerCase().includes(q)) return true;
      if (card.flavor.toLowerCase().includes(q)) return true;
      if (card.effect.some((line) => line.toLowerCase().includes(q))) return true;
      if (card.toLose.some((line) => line.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [searchQuery, statusCards]);

  const autoExpandFiltered =
    searchQuery.trim().length > 0 && filteredStatusCards.length <= 3;

  const allExpanded =
    statusCards.length > 0 &&
    statusCards.every((card) => expandedNames.has(card.name));

  const toggleCard = (name: string) => {
    setExpandedNames((prev) => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  };

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedNames(new Set());
    } else {
      setExpandedNames(new Set(statusCards.map((c) => c.name)));
    }
  };

  const handleJump = (entryId: string) => {
    onNavigate(entryId);
    onClose();
  };

  const overrideCount = useMemo(() => {
    if (!anniv) return 0;
    return Object.values(anniv.matrixOverrides).reduce(
      (acc, list) => acc + list.length,
      0,
    );
  }, [anniv]);

  const packSummaryItems = anniv
    ? [
        { label: 'New Paragraphs', count: Object.keys(anniv.entries).length },
        { label: 'Encounter Tables', count: Object.keys(anniv.encounterTables).length },
        { label: 'New Matrices', count: Object.keys(anniv.reactionMatrices).length },
        { label: 'Matrix Cell Updates', count: overrideCount },
      ]
    : [];

  const subtitle = showTabs
    ? hasAnnivStatuses
      ? '40th Anniversary · Changes, Statuses & 2009 Base'
      : '40th Anniversary · Changes & 2009 Base'
    : '2009 Z-Man Edition · Quick Reference';

  const tabButtonStyle = (isSelected: boolean) =>
    isSelected
      ? {
          backgroundColor: 'var(--accent-gold-soft)',
          borderColor: 'var(--accent-gold)',
          color: 'var(--accent-primary)',
        }
      : {
          backgroundColor: 'transparent',
          borderColor: 'transparent',
          color: 'var(--text-muted)',
        };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Rules Reference"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border shadow-2xl sm:rounded-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <BookOpen
              className="h-5 w-5 shrink-0"
              style={{ color: 'var(--accent-primary)' }}
            />
            <div className="min-w-0">
              <h2
                className="font-display truncate text-base font-bold sm:text-lg"
                style={{ color: 'var(--text-primary)' }}
              >
                Rules Reference
              </h2>
              <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                {subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rules Reference"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-opacity hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs (40th Anniversary mode) */}
        {showTabs && (
          <div
            className="flex gap-1 border-b px-4 py-2 sm:px-5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
            role="tablist"
            aria-label="Rules Reference Sections"
          >
            {hasAnnivRules && (
              <button
                type="button"
                role="tab"
                aria-selected={currentTab === 'changes'}
                onClick={() => setActiveTab('changes')}
                className="min-h-9 flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-opacity hover:opacity-90"
                style={tabButtonStyle(currentTab === 'changes')}
              >
                40th Changes
              </button>
            )}
            {hasAnnivStatuses && (
              <button
                type="button"
                role="tab"
                aria-selected={currentTab === 'status'}
                onClick={() => setActiveTab('status')}
                className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-opacity hover:opacity-90"
                style={tabButtonStyle(currentTab === 'status')}
              >
                <span>Status Cards</span>
                <span
                  className="rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {statusCards.length}
                </span>
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={currentTab === 'base'}
              onClick={() => setActiveTab('base')}
              className="min-h-9 flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-opacity hover:opacity-90"
              style={tabButtonStyle(currentTab === 'base')}
            >
              2009 Base
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {currentTab === 'changes' && anniv?.rules ? (
            <RulesSectionList
              rules={anniv.rules}
              footer={
                <section
                  className="rounded-xl border px-4 py-3.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <h3
                    className="font-display text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Active Pack Contents
                  </h3>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {packSummaryItems.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between rounded-lg border px-3 py-2"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <span
                          className="text-xs"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {item.label}
                        </span>
                        <span
                          className="font-display text-sm font-bold tabular-nums"
                          style={{ color: 'var(--accent-primary)' }}
                        >
                          {item.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              }
            />
          ) : currentTab === 'status' ? (
            <div className="space-y-3">
              {/* Search & Expand/Collapse */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter status cards..."
                    className="h-10 w-full rounded-xl border pl-9 pr-3 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
                {!searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={toggleExpandAll}
                    className="inline-flex h-10 shrink-0 items-center rounded-xl border px-3 text-xs font-bold transition-opacity hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {allExpanded ? 'Collapse all' : 'Expand all'}
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {filteredStatusCards.map((card) => {
                  const isOpen =
                    autoExpandFiltered || expandedNames.has(card.name);
                  const hasLinks = cardHasParagraphLink(card, dataset.entries);
                  return (
                    <div
                      key={card.name}
                      className="overflow-hidden rounded-xl border"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: isOpen
                          ? 'var(--accent-gold)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleCard(card.name)}
                        aria-expanded={isOpen}
                        className="flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-opacity hover:opacity-90"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="font-display truncate text-sm font-bold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {card.name}
                          </span>
                          {hasLinks && (
                            <span
                              className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                              style={{
                                backgroundColor: 'var(--accent-gold-soft)',
                                borderColor: 'var(--accent-gold)',
                                color: 'var(--accent-primary)',
                              }}
                            >
                              New ¶
                            </span>
                          )}
                        </div>
                        {isOpen ? (
                          <ChevronUp
                            className="h-4 w-4 shrink-0"
                            style={{ color: 'var(--text-muted)' }}
                          />
                        ) : (
                          <ChevronDown
                            className="h-4 w-4 shrink-0"
                            style={{ color: 'var(--text-muted)' }}
                          />
                        )}
                      </button>

                      {isOpen && (
                        <div
                          className="space-y-3 border-t px-3.5 py-3"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          {card.flavor && (
                            <p
                              className="text-xs italic leading-relaxed"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {card.flavor}
                            </p>
                          )}

                          <div>
                            <p
                              className="font-display mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em]"
                              style={{ color: 'var(--accent-primary)' }}
                            >
                              — Effect —
                            </p>
                            <StatusLines
                              lines={card.effect}
                              availableEntries={dataset.entries}
                              onJump={handleJump}
                              keyPrefix={`${card.name}-eff`}
                            />
                          </div>

                          {card.toLose.length > 0 && (
                            <div>
                              <p
                                className="font-display mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em]"
                                style={{ color: 'var(--accent-primary)' }}
                              >
                                — To Lose —
                              </p>
                              <StatusLines
                                lines={card.toLose}
                                availableEntries={dataset.entries}
                                onJump={handleJump}
                                keyPrefix={`${card.name}-lose`}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredStatusCards.length === 0 && (
                  <p
                    className="py-6 text-center text-xs"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    No Status cards match &ldquo;{searchQuery}&rdquo;.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <RulesSectionList
              rules={RULES_2009}
              footer={
                !anniversaryActive && hasAnnivPackLoaded ? (
                  <p
                    className="rounded-xl border px-3.5 py-2.5 text-center text-xs leading-relaxed"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    Enable <strong>40th Anniversary Update Pack</strong> in Settings to add
                    the 40th Changes and Status Cards tabs here.
                  </p>
                ) : undefined
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
