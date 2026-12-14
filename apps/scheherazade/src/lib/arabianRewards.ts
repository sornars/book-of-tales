export type ArabianRewardKind =
  | 'destiny'
  | 'story'
  | 'wealth-gain'
  | 'wealth-loss'
  | 'wealth-set'
  | 'other';

export interface ClassifiedArabianReward {
  kind: ArabianRewardKind;
  code: string;
  detail: string;
}

export function classifyArabianReward(reward: string): ClassifiedArabianReward {
  const trimmed = reward.trim();

  const destinyMatch = /^D\s*([+-]?\d+)$/i.exec(trimmed);
  if (destinyMatch) {
    const rawNum = destinyMatch[1];
    const signed = rawNum.startsWith('+') || rawNum.startsWith('-') ? rawNum : `+${rawNum}`;
    const compact = rawNum.startsWith('-') ? `D${rawNum}` : `D${rawNum.replace(/^\+/, '')}`;
    return {
      kind: 'destiny',
      code: compact,
      detail: `Destiny ${signed}`,
    };
  }

  const storyMatch = /^S\s*([+-]?\d+)$/i.exec(trimmed);
  if (storyMatch) {
    const rawNum = storyMatch[1];
    const signed = rawNum.startsWith('+') || rawNum.startsWith('-') ? rawNum : `+${rawNum}`;
    const compact = rawNum.startsWith('-') ? `S${rawNum}` : `S${rawNum.replace(/^\+/, '')}`;
    return {
      kind: 'story',
      code: compact,
      detail: `Story ${signed}`,
    };
  }

  const wealthDeltaMatch = /^W\s*([+-]\d+)(?:\s*\(([^)]+)\))?$/i.exec(trimmed);
  if (wealthDeltaMatch) {
    const delta = wealthDeltaMatch[1];
    const note = wealthDeltaMatch[2]?.trim();
    const isGain = delta.startsWith('+');
    return {
      kind: isGain ? 'wealth-gain' : 'wealth-loss',
      code: note ? `W${delta} (${note})` : `W${delta}`,
      detail: note ? `Wealth ${delta} (${note})` : `Wealth ${delta}`,
    };
  }

  const wealthSetMatch = /^W\s*=\s*(.+)$/i.exec(trimmed);
  if (wealthSetMatch) {
    const level = wealthSetMatch[1].trim();
    return {
      kind: 'wealth-set',
      code: `W=${level}`,
      detail: `Wealth → ${level}`,
    };
  }

  return {
    kind: 'other',
    code: trimmed,
    detail: trimmed,
  };
}
