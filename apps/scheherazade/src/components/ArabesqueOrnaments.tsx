export function ArabesqueCornerFiligree({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`pointer-events-none h-5 w-5 opacity-55 ${className}`.trim()}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ color: 'var(--accent-gold)' }}
    >
      <path d="M2 16V4a2 2 0 0 1 2-2h12" stroke="currentColor" strokeWidth="1.25" />
      <path d="M2 10 Q 5 5, 10 2" stroke="currentColor" strokeWidth="1.15" />
      <path d="M6 12 Q 7.5 7.5, 12 6" stroke="currentColor" strokeWidth="0.95" />
      <path d="M4.5 2.5 L 6.5 4.5 L 4.5 6.5 L 2.5 4.5 Z" fill="currentColor" />
    </svg>
  );
}

export function ArabesqueSectionDivider() {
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
          d="M0 6 L12 6 Q20 1 28 6 T52 6 T76 6 T100 6 T124 6 T148 6 L160 6"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
      <svg
        className="h-5 w-5 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        style={{ color: 'var(--accent-primary)' }}
      >
        <rect
          x="5.5"
          y="5.5"
          width="13"
          height="13"
          stroke="var(--accent-gold)"
          strokeWidth="1.4"
          fill="currentColor"
        />
        <rect
          x="5.5"
          y="5.5"
          width="13"
          height="13"
          transform="rotate(45 12 12)"
          stroke="var(--accent-gold)"
          strokeWidth="1.4"
          fill="currentColor"
        />
        <circle cx="12" cy="12" r="2.2" fill="var(--accent-gold)" />
      </svg>
      <svg
        className="h-3 flex-1"
        viewBox="0 0 160 12"
        preserveAspectRatio="none"
        fill="none"
        style={{ color: 'var(--accent-gold)' }}
      >
        <path
          d="M0 6 L12 6 Q20 1 28 6 T52 6 T76 6 T100 6 T124 6 T148 6 L160 6"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
