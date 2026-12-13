import { ArrowLeft, ChevronRight, FileUp } from 'lucide-react';
import type { TableContext } from '../lib/formulaEval';
import { findNearestEntries } from '../lib/talesLoader';
import type { FontScale, RibbonColor, TaleEntry, TalesDataset } from '../types/tale';
import { CornerFiligree, WavyInkDivider } from './CodexOrnaments';
import { LinkedText } from './LinkedText';
import { OutcomeAccordion } from './OutcomeAccordion';
import { RewardPills } from './RewardPills';
import { TaleBanner } from './TaleBanner';

interface TaleViewProps {
  entry: TaleEntry | undefined;
  requestedId: string;
  dataset: TalesDataset;
  skillAssistEnabled: boolean;
  tableContext: TableContext;
  onUpdateTableContext: (next: TableContext) => void;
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
}

const PROSE_SCALE_CLASSES: Record<FontScale, string> = {
  sm: 'text-base',
  md: 'text-lg sm:text-[19px]',
  lg: 'text-xl sm:text-[21px]',
};

function startsWithLetter(text: string): boolean {
  return /^["'“‘(\[]?[A-Za-z]/.test(text.trim());
}

export function TaleView({
  entry,
  requestedId,
  dataset,
  skillAssistEnabled,
  tableContext,
  onUpdateTableContext,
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
}: TaleViewProps) {
  const proseSizeClass = PROSE_SCALE_CLASSES[fontScale];

  if (!entry) {
    const nearest = findNearestEntries(dataset, requestedId, 4);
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
          style={{ color: 'var(--accent-crimson)' }}
        >
          Entry {requestedId === 'epilogue' ? 'Epilogue' : `#${requestedId}`} Not Found
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm" style={{ color: 'var(--text-secondary)' }}>
          {dataset.meta.source === 'sample' ? (
            <>
              This codex is currently running with the built-in <strong>Sample Codex</strong>{' '}
              (entries <code>1000</code>, <code>1001</code>, <code>1003</code>,{' '}
              <code>1035</code>, <code>1236</code>, and <code>epilogue</code>). Import your{' '}
              <code>tales.json</code> in Settings to unlock the full Book of Tales.
            </>
          ) : (
            <>
              No entry matching{' '}
              <code>{requestedId === 'epilogue' ? 'Epilogue' : `#${requestedId}`}</code> was
              found in the loaded Book of Tales. Double-check the number on your card or map.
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
                    color: 'var(--accent-crimson)',
                  }}
                >
                  #{item.id}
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
          <button
            type="button"
            onClick={() => onNavigate('1000')}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--accent-crimson)' }}
          >
            Jump to #1000
          </button>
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
            <ArrowLeft className="h-3.5 w-3.5" style={{ color: 'var(--accent-crimson)' }} />
            <span>
              Back to {previousId === 'epilogue' ? 'Epilogue' : `#${previousId}`}
            </span>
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
          entry={entry}
          isBookmarked={isBookmarked}
          bookmarkColor={bookmarkColor}
          onToggleBookmark={onToggleBookmark}
        />

        {entry.condition && (
          <aside
            className="mt-4 rounded-lg border-x border-y-2 px-3.5 py-3"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor: 'var(--accent-gold)',
              borderLeftColor: 'var(--accent-crimson)',
              borderRightColor: 'var(--accent-crimson)',
            }}
          >
            <div className="flex items-start gap-2.5">
              <span
                className="mt-0.5 shrink-0 text-sm font-bold"
                style={{ color: 'var(--accent-crimson)' }}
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

        <div className={`font-serif-tale mt-4 space-y-4 leading-relaxed ${proseSizeClass}`}>
          {entry.paragraphs.map((paragraph, index) => (
            <p
              key={index}
              className={
                index === 0 && startsWithLetter(paragraph) ? 'codex-dropcap' : undefined
              }
            >
              <LinkedText
                text={paragraph}
                availableIds={availableIds}
                onNavigate={onNavigate}
              />
            </p>
          ))}
        </div>

        {entry.rewards && entry.rewards.length > 0 && (
          <RewardPills
            rewards={entry.rewards}
            tableContext={tableContext}
            showComputed={skillAssistEnabled}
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
                        style={{ color: 'var(--accent-crimson)' }}
                        aria-label="Special or conditional choice"
                      >
                        ❖
                      </span>
                    )}
                    <span className="font-serif-tale text-base italic leading-snug sm:text-lg">
                      {choice.text}
                    </span>
                  </div>

                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 font-sans text-xs font-bold"
                    style={{
                      backgroundColor: targetAvailable
                        ? 'var(--accent-crimson)'
                        : 'var(--bg-surface)',
                      borderColor: targetAvailable
                        ? 'var(--accent-gold)'
                        : 'var(--border-subtle)',
                      color: targetAvailable ? '#ffffff' : 'var(--text-secondary)',
                    }}
                  >
                    <span>
                      {choice.targetId === 'epilogue' ? 'Epilogue' : `#${choice.targetId}`}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {(entry.skillPrompt || entry.outcomes.length > 0) && (
          <div className="mt-6 space-y-4">
            <WavyInkDivider />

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
              outcomes={entry.outcomes}
              skillAssistEnabled={skillAssistEnabled}
              tableContext={tableContext}
              onUpdateTableContext={onUpdateTableContext}
              availableIds={availableIds}
              onNavigate={onNavigate}
              proseSizeClass={proseSizeClass}
            />
          </div>
        )}
      </div>
    </article>
  );
}
