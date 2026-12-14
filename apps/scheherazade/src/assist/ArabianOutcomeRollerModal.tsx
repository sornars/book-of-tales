import { Dices, Minus, Plus, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DestinyFaceIcon, useModalBehavior } from '@book-of-tales/core';
import {
  resolveD6Outcome,
  resolveDestinyOutcome,
  rollD6,
  rollDestinyDie,
  type DestinyDieFace,
  type DetectedOutcomeRoller,
  type OutcomeRollResolution,
} from './arabianDice';

interface ArabianOutcomeRollerModalProps {
  roller: DetectedOutcomeRoller | null;
  onResolved: (resolution: OutcomeRollResolution) => void;
  onClose: () => void;
}

const DIE_FACES = [1, 2, 3, 4, 5, 6] as const;
const DESTINY_FACES: Array<{
  face: DestinyDieFace;
  symbol: '−' | '0' | '+';
  name: string;
}> = [
  { face: '-', symbol: '−', name: 'Minus' },
  { face: '0', symbol: '0', name: 'Blank' },
  { face: '+', symbol: '+', name: 'Plus' },
];

export function ArabianOutcomeRollerModal({
  roller,
  onResolved,
  onClose,
}: ArabianOutcomeRollerModalProps) {
  useModalBehavior(Boolean(roller), onClose);
  const [modifier, setModifier] = useState(0);

  useEffect(() => {
    setModifier(0);
  }, [roller]);

  if (!roller) return null;

  const isDestiny = roller.kind === 'destiny';

  const handleD6Roll = (dieRoll: number) => {
    const res = resolveD6Outcome(roller.outcomes, dieRoll, modifier);
    onResolved(res);
    onClose();
  };

  const handleDestinyRoll = (face: DestinyDieFace) => {
    const res = resolveDestinyOutcome(roller.outcomes, face);
    onResolved(res);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isDestiny ? 'Destiny Die Outcome Roller' : '1d6 Outcome Roller'}
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-t-2xl border p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p
              className="font-display text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Spoiler-Safe Outcome
            </p>
            <h3
              className="font-display text-lg font-bold"
              style={{ color: 'var(--accent-primary)' }}
            >
              {isDestiny ? 'Destiny Die Roll' : '1d6 Outcome Roll'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close outcome roller"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isDestiny ? (
          <div className="mt-4 space-y-3">
            <button
              type="button"
              onClick={() => handleDestinyRoll(rollDestinyDie())}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Sparkles className="h-5 w-5" />
              <span>Roll Destiny Die & Reveal Outcome</span>
            </button>

            <div>
              <p
                className="text-center text-[11px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Or tap your physical Destiny Die face:
              </p>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {DESTINY_FACES.map(({ face, symbol, name }) => (
                  <button
                    key={face}
                    type="button"
                    onClick={() => handleDestinyRoll(face)}
                    className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border py-2 transition-transform active:scale-95"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <DestinyFaceIcon symbol={symbol} className="block h-4 w-4" />
                    <span
                      className="text-[11px] leading-none"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Roll Modifier (if any)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Decrease roll modifier"
                  disabled={modifier <= -2}
                  onClick={() => setModifier((m) => Math.max(-2, m - 1))}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border disabled:opacity-35"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span
                  className="font-display inline-flex h-9 min-w-10 items-center justify-center rounded-lg border px-2 text-base leading-none font-bold tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--accent-gold)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {modifier > 0 ? `+${modifier}` : modifier}
                </span>
                <button
                  type="button"
                  aria-label="Increase roll modifier"
                  disabled={modifier >= 2}
                  onClick={() => setModifier((m) => Math.min(2, m + 1))}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border disabled:opacity-35"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleD6Roll(rollD6())}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Dices className="h-5 w-5" />
              <span>Roll 1d6 & Reveal Outcome</span>
            </button>

            <div>
              <p
                className="text-center text-[11px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Or tap your physical die roll (1–6):
              </p>
              <div className="mt-1.5 grid grid-cols-6 gap-1.5">
                {DIE_FACES.map((face) => (
                  <button
                    key={face}
                    type="button"
                    onClick={() => handleD6Roll(face)}
                    className="font-display flex min-h-11 items-center justify-center rounded-xl border text-base leading-none font-bold tabular-nums transition-transform active:scale-95"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {face}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
