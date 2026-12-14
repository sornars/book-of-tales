import { CheckCircle2, Dices, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type {
  ContextBarRenderProps,
  OutcomeAssistRenderProps,
} from '@book-of-tales/core';
import {
  detectOutcomeRoller,
  formatDestinyFace,
  type DetectedOutcomeRoller,
  type OutcomeRollResolution,
} from './arabianDice';
import { ArabianOutcomeRollerModal } from './ArabianOutcomeRollerModal';
import { DestinyShifterBar } from './DestinyShifterBar';

export function ArabianAssistProvider({
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  return <>{children}</>;
}

export function ArabianContextBar(props: ContextBarRenderProps) {
  return <DestinyShifterBar {...props} />;
}

export function ArabianOutcomeAssist({
  outcomes,
  entryId,
  onRevealOutcome,
}: OutcomeAssistRenderProps) {
  const [modalRoller, setModalRoller] = useState<DetectedOutcomeRoller | null>(null);
  const [resolution, setResolution] = useState<OutcomeRollResolution | null>(null);

  useEffect(() => {
    setModalRoller(null);
    setResolution(null);
  }, [entryId]);

  const detected = useMemo(() => detectOutcomeRoller(outcomes), [outcomes]);

  if (!detected && !resolution && !modalRoller) {
    return null;
  }

  return (
    <>
      {detected && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setModalRoller(detected)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent-primary)',
              borderColor: 'var(--accent-primary)',
            }}
          >
            {detected.kind === 'destiny' ? (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Roll Destiny Die</span>
              </>
            ) : (
              <>
                <Dices className="h-3.5 w-3.5" />
                <span>Roll 1d6 Bracket</span>
              </>
            )}
          </button>
        </div>
      )}

      {resolution && (
        <div
          className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--accent-gold)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0"
              style={{ color: 'var(--accent-primary)' }}
            />
            {resolution.kind === 'destiny' ? (
              <span>
                Destiny Die: <strong>{formatDestinyFace(resolution.face)}</strong>
                {resolution.matchedLabel ? ` · Revealed ${resolution.matchedLabel}` : ''}
              </span>
            ) : (
              <span>
                Die {resolution.dieRoll}
                {resolution.modifier !== 0 &&
                  ` ${resolution.modifier > 0 ? `+ ${resolution.modifier}` : `- ${Math.abs(resolution.modifier)}`} = ${resolution.total}`}
                {resolution.matchedLabel ? ` · Revealed ${resolution.matchedLabel}` : ''}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setResolution(null)}
            aria-label="Dismiss die roll result"
            className="rounded p-1 opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <ArabianOutcomeRollerModal
        roller={modalRoller}
        onResolved={(res) => {
          setResolution(res);
          onRevealOutcome(res.matchedOutcomeId);
        }}
        onClose={() => setModalRoller(null)}
      />
    </>
  );
}
