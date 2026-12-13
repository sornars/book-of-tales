import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  ShieldAlert,
} from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useCodexConfig } from '../context/CodexConfigContext';
import type { TaleOutcome } from '../types/tale';
import { LinkedText } from './LinkedText';
import { RewardPills } from './RewardPills';

interface OutcomeAccordionProps {
  entryId: string;
  outcomes: TaleOutcome[];
  skillAssistEnabled: boolean;
  availableIds: Set<string>;
  onNavigate: (id: string) => void;
  proseSizeClass: string;
}

export function OutcomeAccordion({
  entryId,
  outcomes,
  skillAssistEnabled,
  availableIds,
  onNavigate,
  proseSizeClass,
}: OutcomeAccordionProps) {
  const { tableAssist } = useCodexConfig();
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const scrollOutcomeIntoView = useCallback((id: string) => {
    window.requestAnimationFrame(() => {
      itemRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, []);

  const handleRevealOutcome = useCallback(
    (outcomeId: string | null) => {
      setOpenIds(outcomeId ? { [outcomeId]: true } : {});
      if (outcomeId) {
        scrollOutcomeIntoView(outcomeId);
      }
    },
    [scrollOutcomeIntoView],
  );

  if (outcomes.length === 0) {
    return null;
  }

  const anyOpen = outcomes.some((o) => Boolean(openIds[o.id]));
  const allOpen = outcomes.every((o) => Boolean(openIds[o.id]));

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

      {skillAssistEnabled &&
        tableAssist?.renderOutcomeAssist?.({
          outcomes,
          entryId,
          onRevealOutcome: handleRevealOutcome,
        })}

      <div className="space-y-2.5">
        {outcomes.map((outcome) => {
          const isOpen = Boolean(openIds[outcome.id]);
          const badgeText = outcome.difficulty ?? outcome.badge;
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
                      {badgeText && (
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border px-2 text-xs font-bold"
                            style={{
                              backgroundColor: 'var(--bg-medallion)',
                              color: 'var(--text-medallion)',
                              borderColor: 'var(--border-medallion)',
                            }}
                          >
                            {badgeText}
                          </span>
                          {skillAssistEnabled &&
                            tableAssist?.renderOutcomeDifficultyExtra?.(outcome)}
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
                    <>
                      <span
                        className="font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {outcome.label}
                      </span>
                      {outcome.badge && (
                        <span
                          className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border px-2 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--bg-medallion)',
                            color: 'var(--text-medallion)',
                            borderColor: 'var(--border-medallion)',
                          }}
                        >
                          {outcome.badge}
                        </span>
                      )}
                    </>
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
    </section>
  );
}
