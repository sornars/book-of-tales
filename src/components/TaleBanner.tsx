import { Bookmark } from 'lucide-react';
import type { TaleEntry } from '../types/tale';

interface TaleBannerProps {
  entry: TaleEntry;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
}

export function TaleBanner({
  entry,
  isBookmarked,
  onToggleBookmark,
}: TaleBannerProps) {
  const displayNumber = entry.id === 'epilogue' ? 'Epilogue' : entry.id;

  return (
    <div
      className="relative overflow-hidden rounded-2xl border p-4 sm:p-5"
      style={{
        backgroundColor: 'var(--bg-banner)',
        borderColor: 'var(--accent-gold)',
        color: 'var(--text-banner)',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="font-display inline-flex items-center rounded-md border px-3 py-1 text-xl font-extrabold tracking-widest sm:text-2xl"
              style={{
                borderColor: 'var(--accent-gold)',
                backgroundColor: 'rgba(196, 154, 69, 0.14)',
                color: 'var(--text-banner)',
              }}
            >
              {displayNumber}
            </span>
            <span
              className="rounded-full border px-2.5 py-0.5 text-xs font-medium"
              style={{
                borderColor: 'rgba(246, 235, 212, 0.25)',
                color: 'rgba(246, 235, 212, 0.85)',
              }}
            >
              Book p. {entry.page}
            </span>
          </div>
          {entry.title && (
            <h2
              className="font-display mt-2.5 text-base font-semibold tracking-wide sm:text-lg"
              style={{ color: 'var(--accent-gold)' }}
            >
              {entry.title}
            </h2>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleBookmark}
          aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this entry'}
          aria-pressed={isBookmarked}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors"
          style={{
            borderColor: isBookmarked
              ? 'var(--accent-gold)'
              : 'rgba(246, 235, 212, 0.25)',
            backgroundColor: isBookmarked
              ? 'rgba(196, 154, 69, 0.22)'
              : 'rgba(255, 255, 255, 0.05)',
            color: isBookmarked ? 'var(--accent-gold)' : 'var(--text-banner)',
          }}
        >
          <Bookmark className="h-5 w-5" fill={isBookmarked ? 'currentColor' : 'none'} />
        </button>
      </div>
    </div>
  );
}
