import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  Pause,
  Play,
  ShieldAlert,
  Square,
  Volume2,
} from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useCodexConfig } from '../context/CodexConfigContext';
import type { SpeechReaderState } from '../hooks/useSpeechReader';
import type { MatchedChoiceMeta } from '../lib/paragraphBlocks';
import { buildOutcomeSpeechChunks } from '../lib/speech';
import type { TaleOutcome } from '../types/tale';
import { RewardPills } from './RewardPills';
import { RichParagraphList } from './RichParagraphList';

const EMPTY_AVAILABLE_IDS = new Set<string>();

interface OutcomeAccordionProps {
  entryId: string;
  outcomes: TaleOutcome[];
  outcomeAssistEnabled: boolean;
  inlineRollEnabled: boolean;
  computedExtrasEnabled: boolean;
  availableIds: Set<string>;
  onNavigate: (id: string) => void;
  proseSizeClass: string;
  choicePrompt?: string | null;
  choiceMetaByOutcomeId?: Record<string, MatchedChoiceMeta>;
  speech?: SpeechReaderState;
}

export function OutcomeAccordion({
  entryId,
  outcomes,
  outcomeAssistEnabled,
  inlineRollEnabled,
  computedExtrasEnabled,
  availableIds,
  onNavigate,
  proseSizeClass,
  choicePrompt,
  choiceMetaByOutcomeId,
  speech,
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

  const isChoiceMode = Boolean(choiceMetaByOutcomeId);
  const anyOpen = outcomes.some((o) => Boolean(openIds[o.id]));
  const allOpen = outcomes.every((o) => Boolean(openIds[o.id]));

  const toggleOne = (id: string) => {
    const willOpen = !openIds[id];
    setOpenIds((prev) => ({ ...prev, [id]: willOpen }));
    if (willOpen) {
      scrollOutcomeIntoView(id);
    } else if (speech?.activeSourceId === `outcome:${entryId}:${id}`) {
      speech.stop();
    }
  };

  const hideAll = () => {
    setOpenIds({});
    if (speech?.activeSourceId?.startsWith(`outcome:${entryId}:`)) {
      speech.stop();
    }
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
            {isChoiceMode ? 'Choices (Spoiler Protected)' : 'Outcomes (Spoiler Protected)'}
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

      {isChoiceMode && choicePrompt && (
        <p
          className="font-serif-tale text-sm italic sm:text-base"
          style={{ color: 'var(--text-secondary)' }}
        >
          {choicePrompt}
        </p>
      )}

      {outcomeAssistEnabled &&
        tableAssist?.renderOutcomeAssist?.({
          outcomes,
          entryId,
          onRevealOutcome: handleRevealOutcome,
        })}

      <div className="space-y-2.5">
        {outcomes.map((outcome) => {
          const isOpen = Boolean(openIds[outcome.id]);
          const badgeText = outcome.difficulty ?? outcome.badge;
          const choiceMeta = choiceMetaByOutcomeId?.[outcome.id];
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
                {choiceMeta ? (
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-sans text-xs leading-none font-bold tabular-nums"
                      style={{
                        backgroundColor: isOpen
                          ? 'var(--accent-primary)'
                          : 'var(--bg-medallion)',
                        color: isOpen ? '#ffffff' : 'var(--text-medallion)',
                        borderColor: isOpen
                          ? 'var(--accent-primary)'
                          : 'var(--border-medallion)',
                      }}
                    >
                      {choiceMeta.number}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <span
                        className="font-display block text-xs font-bold tracking-wider uppercase"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        Choice {choiceMeta.number}
                      </span>
                      <p
                        className={`font-serif-tale leading-snug ${proseSizeClass}`}
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {choiceMeta.description}
                      </p>
                      {choiceMeta.rewards.length > 0 && (
                        <RewardPills
                          rewards={choiceMeta.rewards}
                          showComputed={computedExtrasEnabled}
                          availableIds={EMPTY_AVAILABLE_IDS}
                          onNavigate={onNavigate}
                        />
                      )}
                    </div>
                  </div>
                ) : (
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
                              className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border px-2 text-xs leading-none font-bold tabular-nums"
                              style={{
                                backgroundColor: 'var(--bg-medallion)',
                                color: 'var(--text-medallion)',
                                borderColor: 'var(--border-medallion)',
                              }}
                            >
                              {badgeText}
                            </span>
                            {computedExtrasEnabled &&
                              tableAssist?.renderOutcomeDifficultyExtra?.(outcome)}
                          </span>
                        )}
                        {outcome.isFailure && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs leading-none font-semibold"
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
                            className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border px-2 text-xs leading-none font-bold tabular-nums"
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
                )}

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

              {isOpen && (() => {
                const outcomeSpeechId = `outcome:${entryId}:${outcome.id}`;
                const outcomeSpeechChunks =
                  speech?.enabled && speech.supported && outcome.body.length > 0
                    ? buildOutcomeSpeechChunks(outcome)
                    : [];
                const canListen = outcomeSpeechChunks.length > 0 && Boolean(speech);
                const isOutcomeSpeechActive = Boolean(
                  speech &&
                    speech.activeSourceId === outcomeSpeechId &&
                    speech.status !== 'idle',
                );

                return (
                  <div
                    className="space-y-3 border-t px-4 py-3.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {canListen && speech && (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              speech.toggleSpeak(outcomeSpeechId, outcomeSpeechChunks)
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-opacity hover:opacity-90"
                            style={{
                              backgroundColor: isOutcomeSpeechActive
                                ? 'var(--accent-gold-soft)'
                                : 'var(--bg-elevated)',
                              borderColor: isOutcomeSpeechActive
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                              color: isOutcomeSpeechActive
                                ? 'var(--accent-primary)'
                                : 'var(--text-secondary)',
                            }}
                          >
                            {isOutcomeSpeechActive && speech.status === 'loading' ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Generating…</span>
                              </>
                            ) : isOutcomeSpeechActive && speech.status === 'speaking' ? (
                              <>
                                <Pause className="h-3.5 w-3.5" />
                                <span>Pause</span>
                              </>
                            ) : isOutcomeSpeechActive && speech.status === 'paused' ? (
                              <>
                                <Play className="h-3.5 w-3.5" />
                                <span>Resume</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3.5 w-3.5" />
                                <span>Listen</span>
                              </>
                            )}
                          </button>

                          {isOutcomeSpeechActive && (
                            <button
                              type="button"
                              onClick={speech.stop}
                              aria-label="Stop outcome narration"
                              className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-opacity hover:opacity-90"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              <Square className="h-3 w-3" />
                              <span>Stop</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <RichParagraphList
                      paragraphs={outcome.body}
                      availableIds={availableIds}
                      onNavigate={onNavigate}
                      proseSizeClass={proseSizeClass}
                      showComputedRewards={computedExtrasEnabled}
                      allowInlineRoll={inlineRollEnabled}
                    />

                    <RewardPills
                      rewards={outcome.rewards}
                      showComputed={computedExtrasEnabled}
                      availableIds={availableIds}
                      onNavigate={onNavigate}
                      className="pt-1"
                    />
                  </div>
                );
              })()}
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
            <span>{isChoiceMode ? 'Reveal All Choices' : 'Reveal All Outcomes'}</span>
          </button>
        </div>
      )}
    </section>
  );
}
