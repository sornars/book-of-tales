import { Dices, Minus, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { evaluateDifficulty, type TableContext } from '../lib/formulaEval';
import {
  resolveSkillCheck,
  rollD6,
  type SkillCheckPair,
  type SkillCheckResolution,
} from '../lib/skillChecks';

interface SkillCheckModalProps {
  pair: SkillCheckPair | null;
  tableContext: TableContext;
  onUpdateTableContext: (next: TableContext) => void;
  onResolved: (resolution: SkillCheckResolution) => void;
  onClose: () => void;
}

const DIE_FACES = [1, 2, 3, 4, 5, 6] as const;
const LOCATIONS = [1, 2, 3, 4, 5, 6] as const;
const AGES = [1, 2, 3] as const;

export function SkillCheckModal({
  pair,
  tableContext,
  onUpdateTableContext,
  onResolved,
  onClose,
}: SkillCheckModalProps) {
  useModalBehavior(Boolean(pair), onClose);

  const [savedRanks, setSavedRanks] = useLocalStorage<Record<string, number>>(
    'fk-skill-ranks',
    {},
  );
  const [skillRank, setSkillRank] = useState(0);

  const maxRank = pair?.isCompositeTotal ? 18 : 6;
  const presets = pair?.isCompositeTotal ? [0, 2, 4, 6] : [0, 1, 2, 3];

  useEffect(() => {
    if (!pair) {
      setSkillRank(0);
      return;
    }
    const stored = Object.hasOwn(savedRanks, pair.skill) ? savedRanks[pair.skill] : 0;
    const clamped =
      typeof stored === 'number' && Number.isFinite(stored)
        ? Math.min(maxRank, Math.max(0, Math.round(stored)))
        : 0;
    setSkillRank(clamped);
  }, [pair, maxRank, savedRanks]);

  if (!pair) return null;

  const updateRank = (nextRank: number) => {
    const clamped = Math.min(maxRank, Math.max(0, nextRank));
    setSkillRank(clamped);
    setSavedRanks((prev) => ({ ...prev, [pair.skill]: clamped }));
  };

  const diffEval = evaluateDifficulty(pair.difficulty, tableContext);
  const target = diffEval?.resolved ?? null;

  const handleApplyRoll = (dieRoll: number) => {
    if (target === null) return;
    const resolution = resolveSkillCheck(pair, dieRoll, skillRank, target);
    onResolved(resolution);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Skill check: ${pair.skill}`}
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
              Skill Check
            </p>
            <h3
              className="font-display text-lg font-bold"
              style={{ color: 'var(--accent-crimson)' }}
            >
              {pair.skill}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close skill check roller"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Target readout */}
        <div
          className="mt-3 flex items-center justify-between rounded-xl border px-3.5 py-2.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: target !== null ? 'var(--accent-gold)' : 'var(--border-subtle)',
          }}
        >
          <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Target ({pair.difficulty})
          </span>
          <span
            className="font-display text-lg font-extrabold"
            style={{ color: target !== null ? 'var(--accent-crimson)' : 'var(--text-muted)' }}
          >
            {target !== null ? target : '—'}
          </span>
        </div>

        {/* Inline table context prompt if Location # or Age # is unset */}
        {diffEval?.missing === 'location' && (
          <div
            className="mt-3 rounded-xl border p-3"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor: 'var(--accent-gold)',
            }}
          >
            <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              Select Location # to calculate target:
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() =>
                    onUpdateTableContext({ ...tableContext, locationNumber: loc })
                  }
                  className="h-9 min-w-9 rounded-lg border px-2.5 text-sm font-bold"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>
        )}

        {diffEval?.missing === 'age' && (
          <div
            className="mt-3 rounded-xl border p-3"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor: 'var(--accent-gold)',
            }}
          >
            <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              Select Current Age # to calculate target:
            </p>
            <div className="mt-2 flex gap-1.5">
              {AGES.map((age) => (
                <button
                  key={age}
                  type="button"
                  onClick={() =>
                    onUpdateTableContext({ ...tableContext, currentAge: age })
                  }
                  className="h-9 min-w-9 rounded-lg border px-3 text-sm font-bold"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {age}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Skill Rank Stepper */}
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Your Skill Rank Bonus
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Decrease skill rank"
                disabled={skillRank <= 0}
                onClick={() => updateRank(skillRank - 1)}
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
                className="font-display inline-flex h-9 min-w-10 items-center justify-center rounded-lg border px-2 text-base font-extrabold"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--accent-gold)',
                  color: 'var(--text-primary)',
                }}
              >
                +{skillRank}
              </span>
              <button
                type="button"
                aria-label="Increase skill rank"
                disabled={skillRank >= maxRank}
                onClick={() => updateRank(skillRank + 1)}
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

          <div className="mt-2 flex items-center gap-1.5">
            {presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => updateRank(p)}
                className="rounded-md border px-2.5 py-1 text-xs font-semibold"
                style={{
                  backgroundColor:
                    skillRank === p ? 'var(--accent-gold-soft)' : 'var(--bg-surface)',
                  borderColor:
                    skillRank === p ? 'var(--accent-gold)' : 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                +{p}
              </button>
            ))}
          </div>
        </div>

        {/* Roll 1d6 + Physical Die Input */}
        <div className="mt-4 space-y-3">
          <button
            type="button"
            disabled={target === null}
            onClick={() => handleApplyRoll(rollD6())}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-opacity disabled:opacity-40"
            style={{ backgroundColor: 'var(--accent-crimson)' }}
          >
            <Dices className="h-5 w-5" />
            <span>Roll 1d6 & Reveal Result</span>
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
                  disabled={target === null}
                  onClick={() => handleApplyRoll(face)}
                  className="font-display flex min-h-11 items-center justify-center rounded-xl border text-base font-bold transition-transform active:scale-95 disabled:opacity-40"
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
      </div>
    </div>
  );
}
