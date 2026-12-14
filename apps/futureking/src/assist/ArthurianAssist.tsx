import { CheckCircle2, Dices, ShieldAlert, X } from 'lucide-react';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  useLocalStorage,
  type OutcomeAssistRenderProps,
  type TaleOutcome,
} from '@book-of-tales/core';
import { evaluateDifficulty, evaluateReward, type TableContext } from './formulaEval';
import {
  extractRolledSkillChecks,
  type SkillCheckPair,
  type SkillCheckResolution,
} from './skillChecks';
import { SkillCheckModal } from './SkillCheckModal';
import { TableContextBar } from './TableContextBar';

interface ArthurianTableContextValue {
  tableContext: TableContext;
  setTableContext: (
    value: TableContext | ((prev: TableContext) => TableContext),
  ) => void;
}

const ArthurianTableContext = createContext<ArthurianTableContextValue | null>(null);

function useArthurianTableContext(): ArthurianTableContextValue {
  const ctx = useContext(ArthurianTableContext);
  if (!ctx) {
    throw new Error('Arthurian assist components require ArthurianAssistProvider');
  }
  return ctx;
}

export function ArthurianAssistProvider({
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  const [tableContext, setTableContext] = useLocalStorage<TableContext>(
    'fk-table-context',
    { locationNumber: null, currentAge: null },
  );

  const value = useMemo(
    () => ({ tableContext, setTableContext }),
    [tableContext, setTableContext],
  );

  return (
    <ArthurianTableContext.Provider value={value}>
      {children}
    </ArthurianTableContext.Provider>
  );
}

export function ArthurianContextBar() {
  const { tableContext, setTableContext } = useArthurianTableContext();
  return <TableContextBar value={tableContext} onChange={setTableContext} />;
}

export function ArthurianOutcomeAssist({
  outcomes,
  entryId,
  onRevealOutcome,
}: OutcomeAssistRenderProps) {
  const { tableContext, setTableContext } = useArthurianTableContext();
  const [activeCheck, setActiveCheck] = useState<SkillCheckPair | null>(null);
  const [resolution, setResolution] = useState<SkillCheckResolution | null>(null);

  useEffect(() => {
    setActiveCheck(null);
    setResolution(null);
  }, [entryId]);

  const rolledChecks = useMemo(
    () => extractRolledSkillChecks(outcomes),
    [outcomes],
  );

  if (rolledChecks.length === 0 && !resolution && !activeCheck) {
    return null;
  }

  return (
    <>
      {rolledChecks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {rolledChecks.map((pair) => {
            const diffEval = evaluateDifficulty(pair.difficulty, tableContext);
            const targetText =
              diffEval?.isDynamic && diffEval.resolved !== null
                ? `${pair.difficulty} (= ${diffEval.resolved})`
                : pair.difficulty;
            return (
              <button
                key={pair.key}
                type="button"
                onClick={() => setActiveCheck(pair)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  borderColor: 'var(--accent-primary)',
                  color: '#ffffff',
                }}
              >
                <Dices className="h-3.5 w-3.5" />
                <span>
                  {pair.skill} · {targetText}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {resolution && (
        <div
          className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
          style={{
            backgroundColor: resolution.passed
              ? 'var(--accent-gold-soft)'
              : 'var(--danger-bg)',
            borderColor: resolution.passed
              ? 'var(--accent-gold)'
              : 'var(--accent-primary)',
            color: resolution.passed
              ? 'var(--text-primary)'
              : 'var(--danger-text)',
          }}
        >
          <div className="flex items-center gap-2">
            {resolution.passed ? (
              <CheckCircle2
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--accent-primary)' }}
              />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            <span>
              {resolution.skill}: Die {resolution.dieRoll} + Rank {resolution.skillRank} ={' '}
              <strong>{resolution.total}</strong> vs Target {resolution.target} ·{' '}
              <strong>{resolution.passed ? 'Success!' : 'Failure'}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setResolution(null)}
            aria-label="Dismiss skill check result"
            className="rounded p-1 opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <SkillCheckModal
        pair={activeCheck}
        tableContext={tableContext}
        onUpdateTableContext={setTableContext}
        onResolved={(res) => {
          setResolution(res);
          onRevealOutcome(res.matchedOutcomeId);
        }}
        onClose={() => setActiveCheck(null)}
      />
    </>
  );
}

export function ArthurianOutcomeDifficultyExtra({ outcome }: { outcome: TaleOutcome }) {
  const { tableContext } = useArthurianTableContext();
  const diffEval = evaluateDifficulty(outcome.difficulty, tableContext);
  if (!diffEval?.isDynamic || diffEval.resolved === null) {
    return null;
  }
  return (
    <span
      className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs leading-none font-bold tabular-nums"
      style={{
        backgroundColor: 'var(--accent-gold-soft)',
        borderColor: 'var(--accent-gold)',
        color: 'var(--accent-primary)',
      }}
    >
      = {diffEval.resolved}
    </span>
  );
}

export function ArthurianRewardExtra({ reward }: { reward: string }) {
  const { tableContext } = useArthurianTableContext();
  const evalResult = evaluateReward(reward, tableContext);
  if (!evalResult || evalResult.resolved === null) {
    return null;
  }
  return (
    <span
      className="rounded px-1.5 py-0.5 text-[11px] font-bold text-white"
      style={{ backgroundColor: 'var(--accent-primary)' }}
    >
      +{evalResult.resolved} Destiny
    </span>
  );
}
