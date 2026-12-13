import { ChevronDown, ChevronUp, Eye, EyeOff, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { evaluateDifficulty, type TableContext } from '../lib/formulaEval';
import type { TaleOutcome } from '../types/tale';
import { LinkedText } from './LinkedText';
import { RewardPills } from './RewardPills';

interface OutcomeAccordionProps {
  outcomes: TaleOutcome[];
  tableContext: TableContext;
  availableIds: Set<string>;
  onNavigate: (id: string) => void;
  proseSizeClass: string;
}

export function OutcomeAccordion({
  outcomes,
  tableContext,
  availableIds,
  onNavigate,
  proseSizeClass,
}: OutcomeAccordionProps) {
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  if (outcomes.length === 0) {
    return null;
  }

  const allOpen = outcomes.every((o) => Boolean(openIds[o.id]));

  const toggleOne = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAll = () => {
    if (allOpen) {
      setOpenIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const outcome of outcomes) {
        next[outcome.id] = true;
      }
      setOpenIds(next);
    }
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
        <button
          type="button"
          onClick={toggleAll}
          className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-90"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {allOpen ? (
            <>
              <EyeOff className="h-3.5 w-3.5" />
              <span>Hide All</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              <span>Reveal All</span>
            </>
          )}
        </button>
      </div>

      <div className="space-y-2.5">
        {outcomes.map((outcome) => {
          const isOpen = Boolean(openIds[outcome.id]);
          const diffEval = evaluateDifficulty(outcome.difficulty, tableContext);
          return (
            <div
              key={outcome.id}
              className="overflow-hidden rounded-xl border transition-colors"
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
                            className="inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold"
                            style={{
                              backgroundColor: 'var(--bg-banner)',
                              color: 'var(--text-banner)',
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
    </section>
  );
}
