import {
  BookOpen,
  Bookmark,
  Compass,
  FileUp,
  History,
  ScrollText,
  Search,
  Sparkles,
} from 'lucide-react';
import { useMemo } from 'react';
import type { HomeViewRenderProps } from '@book-of-tales/core';
import { extractArabianExtras } from '../lib/arabianMatrices';
import { isSoloEntryId } from '../lib/arabianRefs';
import { extractSoloQuests } from '../lib/soloQuests';
import {
  ArabesqueCornerFiligree,
  ArabesqueSectionDivider,
} from './ArabesqueOrnaments';

export function ArabianHomeView({
  dataset,
  recentIds,
  bookmarks,
  enabledDatasetToggles,
  onNavigate,
  onOpenCodexManager,
  onOpenTool,
}: HomeViewRenderProps) {
  const isSample = dataset.meta.source === 'sample';
  const anniversaryActive = Boolean(enabledDatasetToggles?.anniversary40);
  const extras = useMemo(() => extractArabianExtras(dataset), [dataset]);
  const soloQuests = useMemo(() => extractSoloQuests(dataset), [dataset]);
  const tableCount = extras ? Object.keys(extras.encounterTables).length : 0;
  const matrixIds = useMemo(
    () => (extras ? Object.keys(extras.reactionMatrices).sort() : []),
    [extras],
  );
  const matrixCount = matrixIds.length;
  const matrixRangeLabel =
    matrixIds.length > 0 ? `${matrixIds[0]}–${matrixIds[matrixIds.length - 1]}` : '';
  const paragraphRangeLabel = anniversaryActive ? '174–2907' : '174–2600';

  const sampleIds = useMemo(
    () => (isSample ? Object.keys(dataset.entries) : []),
    [dataset.entries, isSample],
  );

  const uniqueResumeIds = useMemo(() => {
    const seen = new Set<string>();
    const combined: Array<{ id: string; kind: 'bookmark' | 'recent' }> = [];
    for (const b of bookmarks) {
      if (!seen.has(b.id)) {
        seen.add(b.id);
        combined.push({ id: b.id, kind: 'bookmark' });
      }
    }
    for (const id of recentIds) {
      if (!seen.has(id)) {
        seen.add(id);
        combined.push({ id, kind: 'recent' });
      }
    }
    return combined.slice(0, 8);
  }, [bookmarks, recentIds]);

  return (
    <article
      className="codex-folio-card relative rounded-xl border px-5 py-6 sm:px-8 sm:py-8"
      style={{ borderColor: 'var(--border-strong)' }}
    >
      <ArabesqueCornerFiligree className="pointer-events-none absolute left-2.5 top-2.5" />
      <ArabesqueCornerFiligree className="pointer-events-none absolute right-2.5 top-2.5 rotate-90" />
      <ArabesqueCornerFiligree className="pointer-events-none absolute bottom-2.5 left-2.5 -rotate-90" />
      <ArabesqueCornerFiligree className="pointer-events-none absolute bottom-2.5 right-2.5 rotate-180" />

      <div className="mx-auto max-w-xl text-center">
        <p
          className="font-display text-xs font-bold uppercase tracking-[0.14em]"
          style={{ color: 'var(--text-muted)' }}
        >
          {isSample ? 'Welcome to Scheherazade' : 'Ready for the Table'}
        </p>
        <h2
          className="font-display mt-1 text-2xl font-bold tracking-tight sm:text-[28px]"
          style={{ color: 'var(--accent-primary)' }}
        >
          {isSample ? 'Sample Codex Mode' : 'Tales of the Arabian Nights'}
        </h2>

        <p
          className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed sm:text-base"
          style={{ color: 'var(--text-secondary)' }}
        >
          {isSample ? (
            <>
              Import your local <code>tales.json</code> to unlock the full Book of
              Tales (paragraphs <code>174–2600</code>), Encounter Tables, and Reaction
              Matrices offline in your browser.
            </>
          ) : (
            <>
              Resolve encounters directly from map to paragraph, or type any
              paragraph number (<code>{paragraphRangeLabel}</code>) in the lookup bar above.
            </>
          )}
        </p>

        {/* Dataset Summary Pills */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span
            className="rounded-full border px-3 py-1 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor: 'var(--accent-gold)',
              color: 'var(--text-primary)',
            }}
          >
            {dataset.meta.entryCount.toLocaleString()} paragraphs
          </span>
          {tableCount > 0 && (
            <span
              className="rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {tableCount} Encounter Tables
            </span>
          )}
          {matrixCount > 0 && (
            <span
              className="rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {matrixCount} Matrices ({matrixRangeLabel})
            </span>
          )}
          {anniversaryActive && (
            <span
              className="rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                borderColor: 'var(--accent-gold)',
                color: 'var(--accent-primary)',
              }}
            >
              40th Anniversary
            </span>
          )}
          {soloQuests.length > 0 && (
            <span
              className="rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {soloQuests.length} Solo Quests
            </span>
          )}
        </div>

        {/* Primary Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {isSample ? (
            <>
              <button
                type="button"
                onClick={onOpenCodexManager}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <FileUp className="h-4 w-4" />
                <span>Import tales.json</span>
              </button>
              {extras && (
                <button
                  type="button"
                  onClick={() => onOpenTool('encounter-matrix')}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent-gold-soft)',
                    borderColor: 'var(--accent-gold)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Compass className="h-4 w-4" />
                  <span>Try Encounters &amp; Matrices</span>
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenTool('encounter-matrix')}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Compass className="h-4 w-4" />
                <span>Open Encounters &amp; Matrices</span>
              </button>
              {soloQuests.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenTool('solo-quests')}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl border px-5 py-3 text-sm font-bold transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent-gold-soft)',
                    borderColor: 'var(--accent-gold)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ScrollText className="h-4 w-4" />
                  <span>Solo Quests &amp; Milestones</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenTool('rules-reference')}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border px-5 py-3 text-sm font-bold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-gold-soft)',
                  borderColor: 'var(--accent-gold)',
                  color: 'var(--text-primary)',
                }}
              >
                <BookOpen className="h-4 w-4" />
                <span>
                  {anniversaryActive ? '40th Anniversary Rules' : '2009 Rules Reference'}
                </span>
              </button>
            </>
          )}
        </div>

        <div className="my-6">
          <ArabesqueSectionDivider />
        </div>

        {/* Quick Resume (Full Codex) or Sample Paragraphs (Sample Mode) */}
        {isSample ? (
          <div>
            <p
              className="font-display text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Explore Sample Paragraphs
            </p>
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              {sampleIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(id)}
                  className="min-h-9 rounded-xl border px-3 py-1.5 text-xs font-bold transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  #{id}
                </button>
              ))}
            </div>
          </div>
        ) : uniqueResumeIds.length > 0 ? (
          <div>
            <p
              className="font-display text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Quick Resume
            </p>
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              {uniqueResumeIds.map(({ id, kind }) => (
                <button
                  key={`${kind}-${id}`}
                  type="button"
                  onClick={() => onNavigate(id)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor:
                      kind === 'bookmark'
                        ? 'var(--accent-gold)'
                        : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {kind === 'bookmark' ? (
                    <Bookmark
                      className="h-3.5 w-3.5"
                      style={{ color: 'var(--accent-primary)' }}
                    />
                  ) : (
                    <History
                      className="h-3.5 w-3.5"
                      style={{ color: 'var(--text-muted)' }}
                    />
                  )}
                  <span>{isSoloEntryId(id) ? id : `#${id}`}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div
            className="flex items-center justify-center gap-2 text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span>
              Tip: Typing unique digits in the lookup bar jumps straight to that
              paragraph.
            </span>
          </div>
        )}

        {/* Compact Tabletop Legend */}
        <p
          className="mt-5 inline-flex flex-wrap items-center justify-center gap-1.5 text-[11px]"
          style={{ color: 'var(--text-muted)' }}
        >
          <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
          <span>Destiny Die − / 0 / + shifts ±1</span>
          <span>·</span>
          <span>
            Rewards: <strong>D</strong> Destiny · <strong>S</strong> Story ·{' '}
            <strong>W±</strong> Wealth
            {soloQuests.length > 0 && (
              <>
                {' '}
                · <strong>Q±</strong> Quest
              </>
            )}
          </span>
        </p>
      </div>
    </article>
  );
}
