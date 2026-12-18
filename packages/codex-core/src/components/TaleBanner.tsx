import type { ReactNode } from 'react';
import { useCodexConfig } from '../context/CodexConfigContext';
import type { RibbonColor, TaleEntry } from '../types/tale';
import { SilkRibbonBookmark } from './CodexOrnaments';

interface TaleBannerProps {
  entry: TaleEntry;
  isBookmarked: boolean;
  bookmarkColor?: RibbonColor;
  onToggleBookmark: () => void;
  speechButton?: ReactNode;
}

export function TaleBanner({
  entry,
  isBookmarked,
  bookmarkColor = 'crimson',
  onToggleBookmark,
  speechButton,
}: TaleBannerProps) {
  const { formatEntryLabel, pageLabelPrefix = 'Folio p.' } = useCodexConfig();
  const rawLabel = formatEntryLabel(entry.id);
  const displayNumber = rawLabel.startsWith('#') ? rawLabel.slice(1) : rawLabel;

  return (
    <div className="relative flex items-start justify-between gap-2 pb-1">
      <div className="flex w-8 shrink-0 items-start justify-start pt-0.5">
        {speechButton}
      </div>

      <div className="min-w-0 flex-1 pt-1 text-center">
        <div className="flex items-center justify-center gap-2.5">
          <span
            className="h-[1.5px] max-w-14 flex-1"
            style={{
              background: 'linear-gradient(90deg, transparent, var(--accent-gold))',
            }}
            aria-hidden="true"
          />
          <span className="codex-cartouche font-display inline-flex items-center rounded px-5 py-1 text-xl font-extrabold tracking-widest sm:text-2xl">
            {displayNumber}
          </span>
          <span
            className="h-[1.5px] max-w-14 flex-1"
            style={{
              background: 'linear-gradient(90deg, var(--accent-gold), transparent)',
            }}
            aria-hidden="true"
          />
        </div>

        {entry.title && (
          <h2
            className="font-display mt-2 text-base font-bold tracking-wide sm:text-lg"
            style={{ color: 'var(--accent-primary)' }}
          >
            {entry.title}
          </h2>
        )}

        {entry.page > 0 && (
          <p
            className="mt-0.5 text-xs font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            {pageLabelPrefix} {entry.page}
          </p>
        )}
      </div>

      <div className="-mt-3 flex w-8 shrink-0 justify-end sm:-mt-4">
        <SilkRibbonBookmark
          bookmarked={isBookmarked}
          color={bookmarkColor}
          onClick={onToggleBookmark}
        />
      </div>
    </div>
  );
}
