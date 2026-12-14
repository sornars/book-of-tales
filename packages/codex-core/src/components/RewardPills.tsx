import { useCodexConfig } from '../context/CodexConfigContext';
import { LinkedText } from './LinkedText';

interface RewardPillsProps {
  rewards: string[];
  showComputed?: boolean;
  availableIds: Set<string>;
  onNavigate: (id: string) => void;
  className?: string;
}

export function RewardPills({
  rewards,
  showComputed = false,
  availableIds,
  onNavigate,
  className = '',
}: RewardPillsProps) {
  const { renderRewardItem, tableAssist } = useCodexConfig();

  if (rewards.length === 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-md border-l-2 px-3 py-2 text-xs font-bold ${className}`.trim()}
      style={{
        backgroundColor: 'var(--accent-gold-soft)',
        borderColor: 'var(--accent-gold)',
        color: 'var(--text-primary)',
      }}
    >
      <span style={{ color: 'var(--accent-primary)' }} aria-hidden="true">
        [
      </span>
      {rewards.map((reward, idx) => (
        <span key={idx} className="inline-flex flex-wrap items-center gap-1.5">
          {idx > 0 && (
            <span
              className="mr-0.5 font-normal"
              style={{ color: 'var(--accent-gold)' }}
              aria-hidden="true"
            >
              |
            </span>
          )}
          {renderRewardItem ? (
            renderRewardItem(reward, { availableIds, onNavigate, showComputed })
          ) : (
            <>
              <LinkedText
                text={reward}
                availableIds={availableIds}
                onNavigate={onNavigate}
              />
              {showComputed && tableAssist?.renderRewardExtra?.(reward)}
            </>
          )}
        </span>
      ))}
      <span style={{ color: 'var(--accent-primary)' }} aria-hidden="true">
        ]
      </span>
    </div>
  );
}
