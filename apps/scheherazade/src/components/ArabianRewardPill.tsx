import { LinkedText, type RewardItemRenderContext } from '@book-of-tales/core';
import { classifyArabianReward, type ArabianRewardKind } from '../lib/arabianRewards';

const PILL_STYLES: Record<
  Exclude<ArabianRewardKind, 'other'>,
  { backgroundColor: string; color: string; borderColor: string }
> = {
  destiny: {
    backgroundColor: 'var(--pill-destiny-bg)',
    color: 'var(--pill-destiny-text)',
    borderColor: 'var(--pill-destiny-border)',
  },
  story: {
    backgroundColor: 'var(--pill-story-bg)',
    color: 'var(--pill-story-text)',
    borderColor: 'var(--pill-story-border)',
  },
  'wealth-gain': {
    backgroundColor: 'var(--pill-wealth-up-bg)',
    color: 'var(--pill-wealth-up-text)',
    borderColor: 'var(--pill-wealth-up-border)',
  },
  'wealth-loss': {
    backgroundColor: 'var(--pill-wealth-down-bg)',
    color: 'var(--pill-wealth-down-text)',
    borderColor: 'var(--pill-wealth-down-border)',
  },
  'wealth-set': {
    backgroundColor: 'var(--pill-wealth-set-bg)',
    color: 'var(--pill-wealth-set-text)',
    borderColor: 'var(--pill-wealth-set-border)',
  },
};

export function ArabianRewardPill({
  reward,
  context,
}: {
  reward: string;
  context: RewardItemRenderContext;
}) {
  const parsed = classifyArabianReward(reward);

  if (parsed.kind === 'other') {
    return (
      <LinkedText
        text={reward}
        availableIds={context.availableIds}
        onNavigate={context.onNavigate}
      />
    );
  }

  return (
    <span
      title={parsed.detail}
      className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-sans text-xs font-extrabold tracking-wide"
      style={PILL_STYLES[parsed.kind]}
    >
      <span>{parsed.code}</span>
      {context.showComputed && (
        <span className="text-[10px] font-semibold opacity-85">
          {parsed.kind === 'destiny'
            ? 'Destiny'
            : parsed.kind === 'story'
              ? 'Story'
              : 'Wealth'}
        </span>
      )}
    </span>
  );
}
