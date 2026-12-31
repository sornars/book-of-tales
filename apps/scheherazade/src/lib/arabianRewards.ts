import {
  classifySkillReward,
  classifyStatusReward,
  classifyTreasureReward,
} from './arabianTreasures';

export type ArabianRewardKind =
  | 'destiny'
  | 'story'
  | 'wealth-gain'
  | 'wealth-loss'
  | 'wealth-set'
  | 'quest-gain'
  | 'quest-loss'
  | 'milestone'
  | 'treasure'
  | 'treasure-loss'
  | 'skill'
  | 'skill-loss'
  | 'status'
  | 'status-loss'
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

  const questMatch = /^Q\s*([+-]?\d+)$/i.exec(trimmed);
  if (questMatch) {
    const rawNum = questMatch[1];
    const isLoss = rawNum.startsWith('-');
    const signed = isLoss || rawNum.startsWith('+') ? rawNum : `+${rawNum}`;
    return {
      kind: isLoss ? 'quest-loss' : 'quest-gain',
      code: `Q${signed}`,
      detail: `Quest ${signed}`,
    };
  }

  const milestoneMatch = /^Milestone\s+(\d+)\s*:\s*(.+)$/i.exec(trimmed);
  if (milestoneMatch) {
    const num = milestoneMatch[1];
    const location = milestoneMatch[2].trim();
    return {
      kind: 'milestone',
      code: `Milestone ${num}: ${location}`,
      detail: `Place Milestone ${num} marker at ${location}`,
    };
  }

  const treasureMatch = classifyTreasureReward(trimmed);
  if (treasureMatch) {
    return {
      kind: treasureMatch.isLoss ? 'treasure-loss' : 'treasure',
      code: treasureMatch.display,
      detail: treasureMatch.isLoss
        ? `Lose Treasure: ${treasureMatch.label}`
        : `Treasure: ${treasureMatch.label}`,
    };
  }

  const skillMatch = classifySkillReward(trimmed);
  if (skillMatch) {
    return {
      kind: skillMatch.isLoss ? 'skill-loss' : 'skill',
      code: skillMatch.display,
      detail: skillMatch.isLoss
        ? `Lose Skill: ${skillMatch.label}`
        : `Skill: ${skillMatch.label}`,
    };
  }

  const statusMatch = classifyStatusReward(trimmed);
  if (statusMatch) {
    return {
      kind: statusMatch.isLoss ? 'status-loss' : 'status',
      code: statusMatch.display,
      detail: statusMatch.isLoss
        ? `Lose Status: ${statusMatch.label}`
        : `Status: ${statusMatch.label}`,
    };
  }

  return {
    kind: 'other',
    code: trimmed,
    detail: trimmed,
  };
}
