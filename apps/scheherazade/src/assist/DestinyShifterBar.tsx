import { ArrowRight, Dices, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  DestinyFaceIcon,
  type ContextBarRenderProps,
} from '@book-of-tales/core';
import {
  formatDestinyFace,
  rollDestinyDie,
  shiftParagraphId,
  type DestinyDieFace,
} from './arabianDice';
import { isSoloEntryId } from '../lib/arabianRefs';

const FACES: Array<{
  face: DestinyDieFace;
  symbol: '−' | '0' | '+';
  title: string;
}> = [
  { face: '-', symbol: '−', title: 'Minus (−1 paragraph)' },
  { face: '0', symbol: '0', title: 'Blank (stay on paragraph)' },
  { face: '+', symbol: '+', title: 'Plus (+1 paragraph)' },
];

export function DestinyShifterBar({
  activeId,
  availableIds,
  onNavigate,
}: ContextBarRenderProps) {
  const [rolledFace, setRolledFace] = useState<DestinyDieFace | null>(null);

  useEffect(() => {
    setRolledFace(null);
  }, [activeId]);

  if (!activeId || isSoloEntryId(activeId)) {
    return null;
  }

  const minusId = shiftParagraphId(activeId, '-');
  const stayId = shiftParagraphId(activeId, '0');
  const plusId = shiftParagraphId(activeId, '+');

  const targets: Record<DestinyDieFace, string | null> = {
    '-': minusId,
    '0': stayId,
    '+': plusId,
  };

  const rolledTarget = rolledFace ? targets[rolledFace] : null;
  const rolledTargetAvailable = rolledTarget ? availableIds.has(rolledTarget) : false;

  return (
    <div
      className="border-b px-3 py-2 sm:px-5"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1 font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>Destiny Die</span>
          </span>

          <div className="flex items-center gap-1" role="group" aria-label="Destiny Die paragraph shift">
            {FACES.map(({ face, symbol, title }) => {
              const targetId = targets[face];
              const isCurrent = face === '0';
              const isHighlighted = rolledFace === face;
              const targetInCodex = targetId ? availableIds.has(targetId) : false;
              const disabled = targetId === null || isCurrent;
              return (
                <button
                  key={face}
                  type="button"
                  title={title}
                  disabled={disabled}
                  onClick={() => {
                    if (targetId && !isCurrent) {
                      onNavigate(targetId);
                    }
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md border px-2 font-bold transition-colors disabled:opacity-50"
                  style={{
                    backgroundColor: isHighlighted
                      ? 'var(--accent-primary)'
                      : 'var(--bg-surface)',
                    borderColor: isHighlighted
                      ? 'var(--accent-primary)'
                      : targetInCodex || isCurrent
                        ? 'var(--accent-gold)'
                        : 'var(--border-subtle)',
                    color: isHighlighted ? '#ffffff' : 'var(--text-primary)',
                  }}
                >
                  <DestinyFaceIcon symbol={symbol} className="block h-3 w-3" />
                  {targetId && (
                    <span className="leading-none font-normal opacity-80 tabular-nums">
                      #{targetId}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setRolledFace(rollDestinyDie())}
            className="inline-flex h-7 items-center gap-1 rounded-md border px-2.5 font-bold transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent-primary)',
              borderColor: 'var(--accent-primary)',
              color: '#ffffff',
            }}
          >
            <Dices className="h-3.5 w-3.5" />
            <span>Roll</span>
          </button>
        </div>

        {rolledFace && (
          <div className="flex items-center gap-1.5">
            {rolledTarget && rolledTarget !== activeId ? (
              <button
                type="button"
                onClick={() => onNavigate(rolledTarget)}
                className="inline-flex h-7 items-center gap-1 rounded-md border px-2.5 font-bold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: rolledTargetAvailable
                    ? 'var(--accent-gold-soft)'
                    : 'var(--bg-surface)',
                  borderColor: 'var(--accent-gold)',
                  color: 'var(--accent-primary)',
                }}
              >
                <span>Rolled {formatDestinyFace(rolledFace)}</span>
                <ArrowRight className="h-3 w-3" />
                <span>#{rolledTarget}</span>
              </button>
            ) : (
              <span
                className="inline-flex h-7 items-center rounded-md border px-2.5 font-semibold"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--accent-gold)',
                  color: 'var(--text-primary)',
                }}
              >
                Rolled {formatDestinyFace(rolledFace)} · Stay
              </span>
            )}
            <button
              type="button"
              onClick={() => setRolledFace(null)}
              aria-label="Clear Destiny Die roll"
              className="rounded p-1 opacity-70 hover:opacity-100"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
