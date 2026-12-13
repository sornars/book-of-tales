import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dices,
  Eye,
  EyeOff,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { evaluateDifficulty, type TableContext } from '../lib/formulaEval';
import {
  extractRolledSkillChecks,
  type SkillCheckPair,
  type SkillCheckResolution,
} from '../lib/skillChecks';
import type { TaleOutcome } from '../types/tale';
import { LinkedText } from './LinkedText';
import { RewardPills } from './RewardPills';
import { SkillCheckModal } from './SkillCheckModal';

interface OutcomeAccordionProps {
  outcomes: TaleOutcome[];
  skillAssistEnabled: boolean;
  tableContext: TableContext;
  onUpdateTableContext: (next: TableContext) => void;
  availableIds: Set<string>;
  onNavigate: (id: string) => void;
  proseSizeClass: string;
}

export function OutcomeAccordion({
  outcomes,
  skillAssistEnabled,
  tableContext,
  onUpdateTableContext,
  availableIds,
  onNavigate,
  proseSizeClass,
}: OutcomeAccordionProps) {
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const [activeCheck, setActiveCheck] = useState<SkillCheckPair | null>(null);
  const [resolution, setResolution] = useState<SkillCheckResolution | null>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const rolledChecks = useMemo(
    () => extractRolledSkillChecks(outcomes),
    [outcomes],
  );

  if (outcomes.length === 0) {
    return null;
  }

  const anyOpen = outcomes.some((o) => Boolean(openIds[o.id]));
  const allOpen = outcomes.every((o) => Boolean(openIds[o.id]));

  const scrollOutcomeIntoView = (id: string) => {
    window.requestAnimationFrame(() => {
      itemRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const toggleOne = (id: string) => {
    const willOpen = !openIds[id];
    setOpenIds((prev) => ({ ...prev, [id]: willOpen }));
    if (willOpen) {
      scrollOutcomeIntoView(id);
    }
  };

  const hideAll = () => {
    setOpenIds({});
  };

  const revealAll = () => {
    const next: Record<string, boolean> = {};
    for (const outcome of outcomes) {
      next[outcome.id] = true;
    }
    setOpenIds(next);
  };

  return (
    <section aria-label="Outcomes" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="font-display text-xs font-bold uppercase tracking-wider"
            style={{ color: 'var(--text-secondary)' }}
          >
            Outcomes (Spoiler Protected)
          </span>
        </div>
        {anyOpen && (
          <button
            type="button"
            onClick={hideAll}
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <EyeOff className="h-3.5 w-3.5" />
            <span>Hide All</span>
          </button>
        )}
      </div>

      {skillAssistEnabled && rolledChecks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {rolledChecks.map((pair) => {
            const diffEval = evaluateDifficulty(pair.difficulty, tableContext);
            const targetText =
              diffEval?.isDynamic && diffEval.resolved !== null
                ? `${pair.difficulty} (= ${diffEval.resolved})`
                : pair.difficulty;
            return (
              <button
                key={pair.key}
                type="button"
                onClick={() => setActiveCheck(pair)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-crimson)',
                  borderColor: 'var(--accent-crimson)',
                  color: '#ffffff',
                }}
              >
                <Dices className="h-3.5 w-3.5" />
                <span>
                  {pair.skill} · {targetText}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {skillAssistEnabled && resolution && (
        <div
          className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
          style={{
            backgroundColor: resolution.passed
              ? 'var(--accent-gold-soft)'
              : 'var(--danger-bg)',
            borderColor: resolution.passed
              ? 'var(--accent-gold)'
              : 'var(--accent-crimson)',
            color: resolution.passed
              ? 'var(--text-primary)'
              : 'var(--danger-text)',
          }}
        >
          <div className="flex items-center gap-2">
            {resolution.passed ? (
              <CheckCircle2
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--accent-crimson)' }}
              />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            <span>
              {resolution.skill}: Die {resolution.dieRoll} + Rank {resolution.skillRank} ={' '}
              <strong>{resolution.total}</strong> vs Target {resolution.target} ·{' '}
              <strong>{resolution.passed ? 'Success!' : 'Failure'}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setResolution(null)}
            aria-label="Dismiss skill check result"
            className="rounded p-1 opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        {outcomes.map((outcome) => {
          const isOpen = Boolean(openIds[outcome.id]);
          const diffEval = skillAssistEnabled
            ? evaluateDifficulty(outcome.difficulty, tableContext)
            : null;
          return (
            <div
              key={outcome.id}
              ref={(el) => {
                itemRefs.current[outcome.id] = el;
              }}
              className="overflow-hidden rounded-lg border transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: isOpen ? 'var(--accent-gold)' : 'var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <button
                type="button"
                onClick={() => toggleOne(outcome.id)}
                aria-expanded={isOpen}
                className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors"
                style={{
                  backgroundColor: isOpen ? 'var(--bg-elevated)' : 'transparent',
                }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {outcome.skill ? (
                    <>
                      <span
                        className="font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {outcome.skill}
                      </span>
                      {outcome.difficulty && (
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border px-2 text-xs font-bold"
                            style={{
                              backgroundColor: 'var(--bg-medallion)',
                              color: 'var(--text-medallion)',
                              borderColor: 'var(--border-medallion)',
                            }}
                          >
                            {outcome.difficulty}
                          </span>
                          {diffEval?.isDynamic && diffEval.resolved !== null && (
                            <span
                              className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-extrabold"
                              style={{
                                backgroundColor: 'var(--accent-gold-soft)',
                                borderColor: 'var(--accent-gold)',
                                color: 'var(--accent-crimson)',
                              }}
                            >
                              = {diffEval.resolved}
                            </span>
                          )}
                        </span>
                      )}
                      {outcome.isFailure && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--danger-bg)',
                            color: 'var(--danger-text)',
                          }}
                        >
                          <ShieldAlert className="h-3 w-3" />
                          Failure
                        </span>
                      )}
                    </>
                  ) : (
                    <span
                      className="font-semibold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {outcome.label}
                    </span>
                  )}
                </div>

                <div
                  className="flex shrink-0 items-center gap-1.5 text-xs font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span>{isOpen ? 'Hide' : 'Reveal'}</span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div
                  className="space-y-3 border-t px-4 py-3.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className={`font-serif-tale space-y-3 leading-relaxed ${proseSizeClass}`}>
                    {outcome.body.map((paragraph, idx) => (
                      <p key={idx}>
                        <LinkedText
                          text={paragraph}
                          availableIds={availableIds}
                          onNavigate={onNavigate}
                        />
                      </p>
                    ))}
                  </div>

                  <RewardPills
                    rewards={outcome.rewards}
                    tableContext={tableContext}
                    showComputed={skillAssistEnabled}
                    availableIds={availableIds}
                    onNavigate={onNavigate}
                    className="pt-1"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!allOpen && outcomes.length > 1 && (
        <div className="flex justify-end pt-0.5">
          <button
            type="button"
            onClick={revealAll}
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Reveal All Outcomes</span>
          </button>
        </div>
      )}

      {skillAssistEnabled && (
        <SkillCheckModal
          pair={activeCheck}
          tableContext={tableContext}
          onUpdateTableContext={onUpdateTableContext}
          onResolved={(res) => {
            setResolution(res);
            setOpenIds(res.matchedOutcomeId ? { [res.matchedOutcomeId]: true } : {});
            if (res.matchedOutcomeId) {
              scrollOutcomeIntoView(res.matchedOutcomeId);
            }
          }}
          onClose={() => setActiveCheck(null)}
        />
      )}
    </section>
  );
}
