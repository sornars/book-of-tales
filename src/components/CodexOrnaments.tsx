import { useId } from 'react';
import { RIBBON_PALETTES, normalizeRibbonColor } from '../lib/bookmarks';
import type { RibbonColor } from '../types/tale';

export function CornerFiligree({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`pointer-events-none h-5 w-5 opacity-45 ${className}`.trim()}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ color: 'var(--accent-gold)' }}
    >
      <path d="M2 14V4a2 2 0 0 1 2-2h10" stroke="currentColor" strokeWidth="1.3" />
      <path d="M6 10V6h4" stroke="currentColor" strokeWidth="1" />
      <circle cx="4" cy="4" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function WavyInkDivider() {
  return (
    <div className="my-4 flex items-center gap-2.5" aria-hidden="true">
      <svg
        className="h-3 flex-1"
        viewBox="0 0 160 12"
        preserveAspectRatio="none"
        fill="none"
        style={{ color: 'var(--accent-gold)' }}
      >
        <path
          d="M0 6 Q 10 1, 20 6 T 40 6 T 60 6 T 80 6 T 100 6 T 120 6 T 140 6 T 160 6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="0 0 20 20"
        fill="currentColor"
        style={{ color: 'var(--accent-crimson)' }}
      >
        <path d="M10 2 L12.5 7.5 L18 10 L12.5 12.5 L10 18 L7.5 12.5 L2 10 L7.5 7.5 Z" />
        <circle cx="10" cy="10" r="2" fill="var(--accent-gold)" />
      </svg>
      <svg
        className="h-3 flex-1"
        viewBox="0 0 160 12"
        preserveAspectRatio="none"
        fill="none"
        style={{ color: 'var(--accent-gold)' }}
      >
        <path
          d="M0 6 Q 10 1, 20 6 T 40 6 T 60 6 T 80 6 T 100 6 T 120 6 T 140 6 T 160 6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

interface SilkRibbonBookmarkProps {
  bookmarked: boolean;
  color: RibbonColor;
  onClick: () => void;
}

export function SilkRibbonBookmark({
  bookmarked,
  color,
  onClick,
}: SilkRibbonBookmarkProps) {
  const gradId = useId();
  const palette = RIBBON_PALETTES[normalizeRibbonColor(color)];

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={bookmarked}
      aria-label={bookmarked ? 'Remove ribbon bookmark' : 'Place ribbon bookmark'}
      title={
        bookmarked
          ? `${palette.label} bookmark placed (tap to tuck)`
          : 'Place silk ribbon bookmark'
      }
      className={`relative flex w-8 shrink-0 flex-col items-center transition-all duration-200 focus:outline-none ${
        bookmarked ? 'h-16' : 'h-8 opacity-75 hover:opacity-100'
      }`}
      style={{ filter: 'drop-shadow(0 3px 4px rgba(0, 0, 0, 0.28))' }}
    >
      <svg
        className="h-full w-full"
        viewBox={bookmarked ? '0 0 36 76' : '0 0 36 38'}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={palette.dark} />
            <stop offset="28%" stopColor={palette.highlight} />
            <stop offset="65%" stopColor={palette.main} />
            <stop offset="100%" stopColor={palette.dark} />
          </linearGradient>
        </defs>
        {bookmarked ? (
          <>
            <path d="M2 0 H34 V74 L18 59 L2 74 Z" fill={`url(#${gradId})`} />
            <line
              x1="6"
              y1="0"
              x2="6"
              y2="69"
              stroke={palette.trim}
              strokeWidth="1"
              strokeOpacity="0.78"
            />
            <line
              x1="30"
              y1="0"
              x2="30"
              y2="69"
              stroke={palette.trim}
              strokeWidth="1"
              strokeOpacity="0.78"
            />
            <path
              d="M18 16 L21 21 L18 26 L15 21 Z"
              fill={palette.trim}
              fillOpacity="0.92"
            />
          </>
        ) : (
          <>
            <path d="M4 0 H32 V36 L18 26 L4 36 Z" fill={`url(#${gradId})`} />
            <line
              x1="8"
              y1="0"
              x2="8"
              y2="31"
              stroke={palette.trim}
              strokeWidth="1"
              strokeOpacity="0.55"
            />
            <line
              x1="28"
              y1="0"
              x2="28"
              y2="31"
              stroke={palette.trim}
              strokeWidth="1"
              strokeOpacity="0.55"
            />
          </>
        )}
      </svg>
    </button>
  );
}

export function MiniRibbonIcon({ color }: { color: RibbonColor }) {
  const palette = RIBBON_PALETTES[normalizeRibbonColor(color)];
  return (
    <svg
      className="h-4 w-3 shrink-0"
      viewBox="0 0 14 18"
      aria-hidden="true"
      style={{ filter: 'drop-shadow(0 1px 1px rgba(0, 0, 0, 0.22))' }}
    >
      <path d="M1 0 H13 V17 L7 13 L1 17 Z" fill={palette.main} />
      <line
        x1="3"
        y1="0"
        x2="3"
        y2="14"
        stroke={palette.trim}
        strokeWidth="0.9"
        strokeOpacity="0.8"
      />
      <line
        x1="11"
        y1="0"
        x2="11"
        y2="14"
        stroke={palette.trim}
        strokeWidth="0.9"
        strokeOpacity="0.8"
      />
    </svg>
  );
}
