import { ArrowLeft, ChevronRight, FileUp, Loader2, Pause, Play, Sparkles, Square, Volume2, X } from 'lucide-react';
import { useMemo } from 'react';
import { useCodexConfig } from '../context/CodexConfigContext';
import type { SpeechReaderState } from '../hooks/useSpeechReader';
import {
  extractLeadingHeading,
  extractMatchedChoiceOutcomes,
  stripTrailingChoiceDestination,
} from '../lib/paragraphBlocks';
import { SPEECH_RATE_PRESETS, buildEntrySpeechChunks } from '../lib/speech';
import { findNearestEntries } from '../lib/talesLoader';
import type { FontScale, RibbonColor, TaleEntry, TalesDataset } from '../types/tale';
import { CornerFiligree as DefaultCornerFiligree, WavyInkDivider } from './CodexOrnaments';
import { LinkedText } from './LinkedText';
import { OutcomeAccordion } from './OutcomeAccordion';
import { RewardPills } from './RewardPills';
import { RichParagraphList } from './RichParagraphList';
import { TaleBanner } from './TaleBanner';

interface TaleViewProps {
  entry: TaleEntry | undefined;
  requestedId: string;
  dataset: TalesDataset;
  outcomeAssistEnabled: boolean;
  inlineRollEnabled: boolean;
  computedExtrasEnabled: boolean;
  availableIds: Set<string>;
  fontScale: FontScale;
  isBookmarked: boolean;
  bookmarkColor?: RibbonColor;
  canGoBack: boolean;
  previousId?: string | null;
  onToggleBookmark: () => void;
  onNavigate: (id: string) => void;
  onBack: () => void;
  onOpenCodexManager?: () => void;
  onGoHome?: () => void;
  speech?: SpeechReaderState;
  contextBadge?: string;
  onClearContextBadge?: () => void;
}

const PROSE_SCALE_CLASSES: Record<FontScale, string> = {
  sm: 'text-base',
  md: 'text-lg sm:text-[19px]',
  lg: 'text-xl sm:text-[21px]',
};

export function TaleView({
  entry,
  requestedId,
  dataset,
  outcomeAssistEnabled,
  inlineRollEnabled,
  computedExtrasEnabled,
  availableIds,
  fontScale,
  isBookmarked,
  bookmarkColor = 'crimson',
  canGoBack,
  previousId = null,
  onToggleBookmark,
  onNavigate,
  onBack,
  onOpenCodexManager,
  onGoHome,
  speech,
  contextBadge,
  onClearContextBadge,
}: TaleViewProps) {
  const {
    defaultEntryId,
    formatEntryLabel,
    normalizeEntryId,
    ornaments,
    sampleNotFoundHelp,
  } = useCodexConfig();

  const CornerFiligree = ornaments?.CornerFiligree ?? DefaultCornerFiligree;
  const SectionDivider = ornaments?.SectionDivider ?? WavyInkDivider;
  const proseSizeClass = PROSE_SCALE_CLASSES[fontScale];

  const { title: effectiveTitle, bodyParagraphs } = useMemo(
    () =>
      entry
        ? extractLeadingHeading(entry.paragraphs, entry.title)
        : { title: undefined, bodyParagraphs: [] as string[] },
    [entry],
  );
  const matchedChoices = useMemo(
    () =>
      entry
        ? extractMatchedChoiceOutcomes(bodyParagraphs, entry.outcomes)
        : null,
    [bodyParagraphs, entry],
  );
  const entrySpeechChunks = useMemo(
    () =>
      entry
        ? buildEntrySpeechChunks({
            title: effectiveTitle,
            condition: entry.condition,
            paragraphs: matchedChoices
              ? matchedChoices.narrativeParagraphs
              : bodyParagraphs,
            choices: entry.choices.map((c) => ({
              ...c,
              text: stripTrailingChoiceDestination(c.text, c.targetId),
            })),
            skillPrompt: entry.skillPrompt,
          })
        : [],
    [bodyParagraphs, effectiveTitle, entry, matchedChoices],
  );

  if (!entry) {
    const nearest = findNearestEntries(dataset, requestedId, 4, normalizeEntryId);
    return (
      <div
        className="codex-folio-card relative rounded-lg border p-6 text-center"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        <CornerFiligree className="absolute left-2 top-2" />
        <CornerFiligree className="absolute right-2 top-2 rotate-90" />
        <CornerFiligree className="absolute bottom-2 left-2 -rotate-90" />
        <CornerFiligree className="absolute bottom-2 right-2 rotate-180" />

        <h2
          className="font-display text-xl font-bold"
          style={{ color: 'var(--accent-primary)' }}
        >
          Entry {formatEntryLabel(requestedId)} Not Found
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm" style={{ color: 'var(--text-secondary)' }}>
          {dataset.meta.source === 'sample' ? (
            sampleNotFoundHelp ?? (
              <>
                This codex is currently running with the built-in <strong>Sample Codex</strong>.
                Import your <code>tales.json</code> in Settings to unlock the full Book of Tales.
              </>
            )
          ) : (
            <>
              No entry matching <code>{formatEntryLabel(requestedId)}</code> was found in the
              loaded Book of Tales. Double-check the number on your card or map.
            </>
          )}
        </p>

        {nearest.length > 0 && (
          <div className="mt-4">
            <p
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Nearest Entries
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              {nearest.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className="rounded-lg border px-3 py-1.5 text-xs font-bold transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--accent-gold)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  {formatEntryLabel(item.id)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {canGoBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Go Back</span>
            </button>
          )}
          {onGoHome ? (
            <button
              type="button"
              onClick={onGoHome}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              Return to Start
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate(defaultEntryId)}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              Jump to {formatEntryLabel(defaultEntryId)}
            </button>
          )}
          {dataset.meta.source === 'sample' && onOpenCodexManager && (
            <button
              type="button"
              onClick={onOpenCodexManager}
              className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                borderColor: 'var(--accent-gold)',
                color: 'var(--text-primary)',
              }}
            >
              <FileUp className="h-4 w-4" />
              <span>Import tales.json</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const bannerEntry =
    effectiveTitle !== entry.title ? { ...entry, title: effectiveTitle } : entry;

  const entrySpeechId = `entry:${entry.id}`;
  const canReadEntry = Boolean(
    speech?.enabled && speech.supported && entrySpeechChunks.length > 0,
  );
  const isEntrySpeechActive = Boolean(
    speech && speech.activeSourceId === entrySpeechId && speech.status !== 'idle',
  );

  const cycleSpeechRate = () => {
    if (!speech) return;
    const currentIdx = SPEECH_RATE_PRESETS.findIndex(
      (preset) => Math.abs(preset - speech.rate) < 0.01,
    );
    const nextIdx =
      currentIdx >= 0 ? (currentIdx + 1) % SPEECH_RATE_PRESETS.length : 1;
    speech.setRate(SPEECH_RATE_PRESETS[nextIdx]);
  };

  const speechButton = canReadEntry ? (
    <button
      type="button"
      onClick={() => speech?.toggleSpeak(entrySpeechId, entrySpeechChunks)}
      aria-label={
        isEntrySpeechActive && speech?.status === 'speaking'
          ? 'Pause read-aloud narration'
          : isEntrySpeechActive && speech?.status === 'paused'
            ? 'Resume read-aloud narration'
            : isEntrySpeechActive && speech?.status === 'loading'
              ? 'Cancel loading narration'
              : 'Read passage aloud'
      }
      title={
        isEntrySpeechActive && speech?.status === 'speaking'
          ? 'Pause narration'
          : isEntrySpeechActive && speech?.status === 'paused'
            ? 'Resume narration'
            : 'Read passage aloud'
      }
      className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors hover:opacity-90"
      style={{
        backgroundColor: isEntrySpeechActive
          ? 'var(--accent-gold-soft)'
          : 'var(--bg-elevated)',
        borderColor: isEntrySpeechActive
          ? 'var(--accent-gold)'
          : 'var(--border-subtle)',
        color: isEntrySpeechActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
      }}
    >
      {isEntrySpeechActive && speech?.status === 'loading' ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : isEntrySpeechActive && speech?.status === 'speaking' ? (
        <Pause className="h-4 w-4" />
      ) : isEntrySpeechActive && speech?.status === 'paused' ? (
        <Play className="h-4 w-4" />
      ) : (
        <Volume2 className="h-4 w-4" />
      )}
    </button>
  ) : undefined;

  return (
    <article className="space-y-4">
      {canGoBack && previousId && (
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-opacity hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>Back to {formatEntryLabel(previousId)}</span>
          </button>
        </div>
      )}

      <div
        className="codex-folio-card relative rounded-lg border px-4 pb-6 pt-3 sm:px-7 sm:pb-7 sm:pt-4"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        <CornerFiligree className="absolute left-2 top-2" />
        <CornerFiligree className="absolute bottom-2 left-2 -rotate-90" />
        <CornerFiligree className="absolute bottom-2 right-2 rotate-180" />

        <TaleBanner
          entry={bannerEntry}
          isBookmarked={isBookmarked}
          bookmarkColor={bookmarkColor}
          onToggleBookmark={onToggleBookmark}
          speechButton={speechButton}
        />

        {contextBadge && (
          <div className="mt-2.5 flex items-center">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                borderColor: 'var(--accent-gold)',
                color: 'var(--text-primary)',
              }}
            >
              <Sparkles
                className="h-3 w-3 shrink-0"
                style={{ color: 'var(--accent-primary)' }}
              />
              <span>{contextBadge}</span>
              {onClearContextBadge && (
                <button
                  type="button"
                  onClick={onClearContextBadge}
                  aria-label="Restore original wording"
                  title="Restore original wording"
                  className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full opacity-75 transition-opacity hover:opacity-100"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          </div>
        )}

        {canReadEntry && isEntrySpeechActive && speech && (
          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--accent-gold)',
            }}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => speech.toggleSpeak(entrySpeechId, entrySpeechChunks)}
                className="inline-flex h-7 items-center gap-1 rounded-md border px-2 font-semibold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-primary)',
                }}
              >
                {speech.status === 'loading' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Loading</span>
                  </>
                ) : speech.status === 'speaking' ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>Resume</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={speech.stop}
                aria-label="Stop narration"
                className="inline-flex h-7 items-center gap-1 rounded-md border px-2 font-medium transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Square className="h-3 w-3" />
                <span>Stop</span>
              </button>
              <span className="font-medium" style={{ color: 'var(--text-muted)' }}>
                {speech.status === 'loading'
                  ? 'Generating narration…'
                  : speech.status === 'paused'
                    ? speech.errorMessage || 'Paused'
                    : speech.activeEngine === 'cloud'
                      ? 'Cloud Narrator'
                      : 'Device Voice'}
              </span>
            </div>
            <button
              type="button"
              onClick={cycleSpeechRate}
              title="Cycle narration speed"
              className="inline-flex h-7 items-center rounded-md border px-2 font-mono text-[11px] font-bold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent-primary)',
              }}
            >
              {speech.rate}×
            </button>
          </div>
        )}

        {entry.condition && (
          <aside
            className="mt-4 rounded-lg border-x border-y-2 px-3.5 py-3"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor: 'var(--accent-gold)',
              borderLeftColor: 'var(--accent-primary)',
              borderRightColor: 'var(--accent-primary)',
            }}
          >
            <div className="flex items-start gap-2.5">
              <span
                className="mt-0.5 shrink-0 text-sm font-bold"
                style={{ color: 'var(--accent-primary)' }}
                aria-hidden="true"
              >
                ❖
              </span>
              <div className="font-serif-tale text-base font-semibold leading-snug sm:text-lg">
                <LinkedText
                  text={entry.condition}
                  availableIds={availableIds}
                  onNavigate={onNavigate}
                />
              </div>
            </div>
          </aside>
        )}

        <div className="mt-4">
          <RichParagraphList
            paragraphs={matchedChoices ? matchedChoices.narrativeParagraphs : bodyParagraphs}
            availableIds={availableIds}
            onNavigate={onNavigate}
            proseSizeClass={proseSizeClass}
            showComputedRewards={computedExtrasEnabled}
            allowInlineRoll={inlineRollEnabled}
            enableDropCap
          />
        </div>

        {entry.rewards && entry.rewards.length > 0 && (
          <RewardPills
            rewards={entry.rewards}
            showComputed={computedExtrasEnabled}
            availableIds={availableIds}
            onNavigate={onNavigate}
            className="mt-4"
          />
        )}

        {entry.choices.length > 0 && (
          <div
            className="mt-6 space-y-2.5 border-t pt-5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <p
              className="font-display text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Choose Your Path
            </p>
            {entry.choices.map((choice, index) => {
              const targetAvailable = availableIds.has(choice.targetId);
              return (
                <button
                  key={`${choice.targetId}-${index}`}
                  type="button"
                  onClick={() => onNavigate(choice.targetId)}
                  className="group flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-all hover:translate-x-0.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: choice.requiresCondition
                      ? 'var(--accent-gold)'
                      : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    {choice.requiresCondition && (
                      <span
                        className="mt-0.5 shrink-0 text-sm font-bold"
                        style={{ color: 'var(--accent-primary)' }}
                        aria-label="Special or conditional choice"
                      >
                        ❖
                      </span>
                    )}
                    <span className="font-serif-tale text-base italic leading-snug sm:text-lg">
                      <LinkedText
                        text={stripTrailingChoiceDestination(choice.text, choice.targetId)}
                        availableIds={availableIds}
                        onNavigate={onNavigate}
                        interactiveRefs={false}
                      />
                    </span>
                  </div>

                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 font-sans text-xs font-bold leading-none"
                    style={{
                      backgroundColor: targetAvailable
                        ? 'var(--ref-link-bg, var(--accent-primary))'
                        : 'var(--bg-surface)',
                      borderColor: targetAvailable
                        ? 'var(--accent-gold)'
                        : 'var(--border-subtle)',
                      color: targetAvailable ? '#ffffff' : 'var(--text-secondary)',
                    }}
                  >
                    <span>{formatEntryLabel(choice.targetId)}</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {(entry.skillPrompt || entry.outcomes.length > 0) && (
          <div className="mt-6 space-y-4">
            <SectionDivider />

            {entry.skillPrompt && (
              <p
                className={`font-serif-tale font-semibold leading-relaxed ${proseSizeClass}`}
                style={{ color: 'var(--text-primary)' }}
              >
                <LinkedText
                  text={entry.skillPrompt}
                  availableIds={availableIds}
                  onNavigate={onNavigate}
                />
              </p>
            )}

            <OutcomeAccordion
              key={entry.id}
              entryId={entry.id}
              outcomes={entry.outcomes}
              outcomeAssistEnabled={outcomeAssistEnabled}
              inlineRollEnabled={inlineRollEnabled}
              computedExtrasEnabled={computedExtrasEnabled}
              availableIds={availableIds}
              onNavigate={onNavigate}
              proseSizeClass={proseSizeClass}
              choicePrompt={matchedChoices?.choicePrompt}
              choiceMetaByOutcomeId={matchedChoices?.choiceMetaByOutcomeId}
              speech={speech}
            />
          </div>
        )}
      </div>
    </article>
  );
}
