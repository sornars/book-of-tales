import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Flag,
  Play,
  ScrollText,
  Search,
  Skull,
  Sparkles,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  useModalBehavior,
  type ExtraHeaderToolRenderProps,
} from '@book-of-tales/core';
import {
  extractSoloQuests,
  findQuestForEntryId,
  getQuestEndingsIds,
  type SoloQuest,
} from '../lib/soloQuests';

export function SoloQuestsModal({
  dataset,
  activeId,
  onNavigate,
  onClose,
}: ExtraHeaderToolRenderProps) {
  useModalBehavior(true, onClose);

  const soloQuests = useMemo(() => extractSoloQuests(dataset), [dataset]);
  const [selectedQuestNumber, setSelectedQuestNumber] = useState<number | null>(
    () => findQuestForEntryId(soloQuests, activeId)?.number ?? null,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [rulesOpen, setRulesOpen] = useState(false);

  const selectedQuest: SoloQuest | null = useMemo(() => {
    if (selectedQuestNumber === null) return null;
    return soloQuests.find((q) => q.number === selectedQuestNumber) ?? null;
  }, [selectedQuestNumber, soloQuests]);

  const filteredQuests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return soloQuests;
    return soloQuests.filter(
      (quest) =>
        quest.title.toLowerCase().includes(q) ||
        String(quest.number).includes(q) ||
        quest.startEntryId.toLowerCase().includes(q),
    );
  }, [searchQuery, soloQuests]);

  const handleJump = (entryId: string) => {
    onNavigate(entryId);
    onClose();
  };

  const endingsIds = selectedQuest ? getQuestEndingsIds(selectedQuest) : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Solo Quests and Milestones"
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
            {selectedQuest && (
              <button
                type="button"
                onClick={() => setSelectedQuestNumber(null)}
                aria-label="Back to all Solo Quests"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <ScrollText
              className="h-5 w-5 shrink-0"
              style={{ color: 'var(--accent-primary)' }}
            />
            <div className="min-w-0">
              <h2
                className="font-display truncate text-base font-bold sm:text-lg"
                style={{ color: 'var(--text-primary)' }}
              >
                {selectedQuest ? selectedQuest.title : 'Solo Quests'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {selectedQuest
                  ? `Quest ${selectedQuest.number} · Book p. ${selectedQuest.startPage}`
                  : `Book of Solo Tales · ${soloQuests.length} quests`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Solo Quests"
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {soloQuests.length === 0 ? (
            <div className="py-10 text-center">
              <p
                className="font-display text-sm font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                No Solo Quests Loaded
              </p>
              <p
                className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed"
                style={{ color: 'var(--text-muted)' }}
              >
                Import a merged <code>tales.json</code> containing the Book of Solo Tales
                to browse quests and milestone indices here.
              </p>
            </div>
          ) : selectedQuest ? (
            <div className="space-y-5">
              {/* Primary Jump Actions */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleJump(selectedQuest.startEntryId)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-opacity hover:opacity-90 sm:col-span-2"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  <Play className="h-4 w-4" />
                  <span>Start Quest ({selectedQuest.startEntryId})</span>
                </button>

                {endingsIds.map((endId, idx) => (
                  <button
                    key={endId}
                    type="button"
                    onClick={() => handleJump(endId)}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-opacity hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      borderColor: 'var(--accent-gold)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {endingsIds.length > 1
                        ? `Endings ${idx + 1} (${endId})`
                        : `Endings (${endId})`}
                    </span>
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => handleJump(selectedQuest.deathEntryId)}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--danger-bg)',
                    borderColor: 'var(--pill-wealth-down-border)',
                    color: 'var(--danger-text)',
                  }}
                >
                  <Skull className="h-3.5 w-3.5" />
                  <span>Death ({selectedQuest.deathEntryId})</span>
                </button>
              </div>

              {/* Spoiler-safe Milestones Index (no milestone titles shown) */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3
                    className="font-display text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Milestones Index
                  </h3>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Spoiler-safe
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {selectedQuest.milestones.map((ms) => {
                    const isCurrent = activeId.toUpperCase() === ms.entryId.toUpperCase();
                    return (
                      <button
                        key={`${ms.number}-${ms.entryId}`}
                        type="button"
                        onClick={() => handleJump(ms.entryId)}
                        className="flex min-h-11 items-center justify-between rounded-xl border px-3.5 py-2 text-left transition-opacity hover:opacity-90"
                        style={{
                          backgroundColor: isCurrent
                            ? 'var(--accent-gold-soft)'
                            : 'var(--bg-elevated)',
                          borderColor: isCurrent
                            ? 'var(--accent-gold)'
                            : 'var(--border-subtle)',
                        }}
                      >
                        <span
                          className="inline-flex items-center gap-2 text-sm font-semibold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          <Flag
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: 'var(--accent-primary)' }}
                          />
                          <span>Milestone {ms.number}</span>
                        </span>
                        <span
                          className="font-display text-xs font-bold tracking-wide"
                          style={{ color: 'var(--accent-primary)' }}
                        >
                          {ms.entryId}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Collapsible Solo Rules Quick Reference */}
              <div
                className="overflow-hidden rounded-xl border"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setRulesOpen((prev) => !prev)}
                  className="flex min-h-10 w-full items-center justify-between px-3.5 py-2 text-left text-xs font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span>Solo Rules Quick Reference</span>
                  {rulesOpen ? (
                    <ChevronUp className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
                  ) : (
                    <ChevronDown className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
                  )}
                </button>
                {rulesOpen && (
                  <ul
                    className="space-y-1.5 border-t px-4 py-3 text-xs leading-relaxed"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <li>• Book of Solo Tales paragraphs do <strong>not</strong> use the Destiny Die.</li>
                    <li>• Draw <strong>2 Encounter cards</strong>, keep 1, and discard the other.</li>
                    <li>• Only <strong>1 Milestone marker</strong> is ever on the map at a time.</li>
                    <li>• Reaching a Milestone skips the Encounter card—read its paragraph directly and remove the marker.</li>
                    <li>• Quest-specific statuses and treasures cannot be lost outside the quest.</li>
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Filter Input */}
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter quests by name or SQ#..."
                  className="h-10 w-full rounded-xl border pl-9 pr-3 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div className="space-y-2">
                {filteredQuests.map((quest) => {
                  const isCurrentQuest =
                    findQuestForEntryId(soloQuests, activeId)?.number === quest.number;
                  return (
                    <button
                      key={quest.number}
                      type="button"
                      onClick={() => setSelectedQuestNumber(quest.number)}
                      className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: isCurrentQuest
                          ? 'var(--accent-gold-soft)'
                          : 'var(--bg-elevated)',
                        borderColor: isCurrentQuest
                          ? 'var(--accent-gold)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold tabular-nums"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--accent-primary)',
                            }}
                          >
                            {quest.number}
                          </span>
                          <span
                            className="font-display truncate text-sm font-bold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {quest.title}
                          </span>
                        </div>
                        <p
                          className="mt-0.5 pl-7 text-xs"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {quest.startEntryId} · {quest.milestones.length} Milestones · p.{' '}
                          {quest.startPage}
                        </p>
                      </div>
                      <ChevronRight
                        className="h-4 w-4 shrink-0"
                        style={{ color: 'var(--text-muted)' }}
                      />
                    </button>
                  );
                })}
                {filteredQuests.length === 0 && (
                  <p
                    className="py-6 text-center text-xs"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    No Solo Quests match &ldquo;{searchQuery}&rdquo;.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
