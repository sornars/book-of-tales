import { evaluateReward, type TableContext } from '../lib/formulaEval';
import { LinkedText } from './LinkedText';

interface RewardPillsProps {
  rewards: string[];
  tableContext: TableContext;
  showComputed?: boolean;
  availableIds: Set<string>;
  onNavigate: (id: string) => void;
  className?: string;
}

export function RewardPills({
  rewards,
  tableContext,
  showComputed = false,
  availableIds,
  onNavigate,
  className = '',
}: RewardPillsProps) {
  if (rewards.length === 0) return null;

  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`.trim()}>
      {rewards.map((reward, idx) => {
        const evalResult = showComputed ? evaluateReward(reward, tableContext) : null;
        return (
          <span
            key={idx}
            className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor: 'var(--accent-gold)',
              color: 'var(--text-primary)',
            }}
          >
            <LinkedText
              text={reward}
              availableIds={availableIds}
              onNavigate={onNavigate}
            />
            {evalResult && evalResult.resolved !== null && (
              <span
                className="rounded px-1.5 py-0.5 text-[11px] font-bold text-white"
                style={{ backgroundColor: 'var(--accent-crimson)' }}
              >
                +{evalResult.resolved} Destiny
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
