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
  'quest-gain': {
    backgroundColor: 'var(--pill-quest-up-bg)',
    color: 'var(--pill-quest-up-text)',
    borderColor: 'var(--pill-quest-up-border)',
  },
  'quest-loss': {
    backgroundColor: 'var(--pill-quest-down-bg)',
    color: 'var(--pill-quest-down-text)',
    borderColor: 'var(--pill-quest-down-border)',
  },
  milestone: {
    backgroundColor: 'var(--pill-milestone-bg)',
    color: 'var(--pill-milestone-text)',
    borderColor: 'var(--pill-milestone-border)',
  },
  treasure: {
    backgroundColor: 'var(--pill-treasure-bg)',
    color: 'var(--pill-treasure-text)',
    borderColor: 'var(--pill-treasure-border)',
  },
  'treasure-loss': {
    backgroundColor: 'var(--pill-wealth-down-bg)',
    color: 'var(--pill-wealth-down-text)',
    borderColor: 'var(--pill-wealth-down-border)',
  },
  skill: {
    backgroundColor: 'var(--pill-skill-bg)',
    color: 'var(--pill-skill-text)',
    borderColor: 'var(--pill-skill-border)',
  },
  'skill-loss': {
    backgroundColor: 'var(--pill-wealth-down-bg)',
    color: 'var(--pill-wealth-down-text)',
    borderColor: 'var(--pill-wealth-down-border)',
  },
  status: {
    backgroundColor: 'var(--pill-status-bg)',
    color: 'var(--pill-status-text)',
    borderColor: 'var(--pill-status-border)',
  },
  'status-loss': {
    backgroundColor: 'var(--pill-status-lose-bg)',
    color: 'var(--pill-status-lose-text)',
    borderColor: 'var(--pill-status-lose-border)',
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

  const isTreasure = parsed.kind === 'treasure' || parsed.kind === 'treasure-loss';
  const isSkill = parsed.kind === 'skill' || parsed.kind === 'skill-loss';
  const isStatus = parsed.kind === 'status' || parsed.kind === 'status-loss';
  const showComputedLabel =
    context.showComputed &&
    parsed.kind !== 'milestone' &&
    (!isTreasure || !/treasure/i.test(parsed.code)) &&
    (!isSkill || !/skill/i.test(parsed.code)) &&
    (!isStatus || !/status/i.test(parsed.code));

  return (
    <span
      title={parsed.detail}
      className="inline-flex items-center justify-center gap-1 rounded-md border px-2 py-1 align-middle font-sans text-xs font-extrabold leading-none tracking-wide"
      style={PILL_STYLES[parsed.kind]}
    >
      {(isTreasure || isSkill || isStatus) && (
        <span aria-hidden="true" className="text-[11px] leading-none">
          {isTreasure ? '✦' : isSkill ? '◆' : '◈'}
        </span>
      )}
      <span>{parsed.code}</span>
      {showComputedLabel && (
        <span className="text-[10px] font-semibold opacity-85">
          {parsed.kind === 'destiny'
            ? 'Destiny'
            : parsed.kind === 'story'
              ? 'Story'
              : parsed.kind === 'quest-gain' || parsed.kind === 'quest-loss'
                ? 'Quest'
                : isTreasure
                  ? 'Treasure'
                  : isSkill
                    ? 'Skill'
                    : isStatus
                      ? 'Status'
                      : 'Wealth'}
        </span>
      )}
    </span>
  );
}
