import { describe, expect, it } from 'vitest';
import { classifyArabianReward } from './arabianRewards';

describe('classifyArabianReward', () => {
  it('classifies Destiny (D), Story (S), and Wealth (W) tokens', () => {
    expect(classifyArabianReward('D1')).toEqual({
      kind: 'destiny',
      code: 'D1',
      detail: 'Destiny +1',
    });
    expect(classifyArabianReward('D+2')).toEqual({
      kind: 'destiny',
      code: 'D2',
      detail: 'Destiny +2',
    });
    expect(classifyArabianReward('S2')).toEqual({
      kind: 'story',
      code: 'S2',
      detail: 'Story +2',
    });
    expect(classifyArabianReward('W+1')).toEqual({
      kind: 'wealth-gain',
      code: 'W+1',
      detail: 'Wealth +1',
    });
    expect(classifyArabianReward('W-1')).toEqual({
      kind: 'wealth-loss',
      code: 'W-1',
      detail: 'Wealth -1',
    });
    expect(classifyArabianReward('W+2 (Rich)')).toEqual({
      kind: 'wealth-gain',
      code: 'W+2 (Rich)',
      detail: 'Wealth +2 (Rich)',
    });
    expect(classifyArabianReward('W=Poor')).toEqual({
      kind: 'wealth-set',
      code: 'W=Poor',
      detail: 'Wealth → Poor',
    });
  });

  it('leaves skills, statuses, and cross-references as other', () => {
    expect(classifyArabianReward('Magic')).toEqual({
      kind: 'other',
      code: 'Magic',
      detail: 'Magic',
    });
    expect(classifyArabianReward('See 42')).toEqual({
      kind: 'other',
      code: 'See 42',
      detail: 'See 42',
    });
  });
});
