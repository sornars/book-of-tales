import { describe, expect, it } from 'vitest';
import {
  extractInlineRewards,
  groupParagraphBlocks,
  parseRollRange,
} from './paragraphBlocks';

describe('paragraphBlocks', () => {
  it('extracts trailing rewards with nested parentheses without splitting inside parens', () => {
    expect(
      extractInlineRewards('You settle happily in the bazaar. [D2/W+1 (Max: Respectable)/Married]'),
    ).toEqual({
      text: 'You settle happily in the bazaar.',
      rewards: ['D2', 'W+1 (Max: Respectable)', 'Married'],
    });

    expect(
      extractInlineRewards('You gain silver. [Gain 3 Destiny | 1 Courtly Skill]'),
    ).toEqual({
      text: 'You gain silver.',
      rewards: ['Gain 3 Destiny', '1 Courtly Skill'],
    });

    expect(extractInlineRewards('Plain prose without rewards.')).toEqual({
      text: 'Plain prose without rewards.',
      rewards: [],
    });
  });

  it('parses roll range brackets accurately', () => {
    expect(parseRollRange('1–3')).toEqual({ min: 1, max: 3 });
    expect(parseRollRange('4+')).toEqual({ min: 4, max: Infinity });
    expect(parseRollRange('2 or less')).toEqual({ min: -Infinity, max: 2 });
    expect(parseRollRange('6')).toEqual({ min: 6, max: 6 });
  });

  it('groups multi-branch conditional outcomes and nested roll options', () => {
    const blocks = groupParagraphBlocks([
      'You may agree to the match, or refuse:',
      'If you refuse: The suitor storms out of the hall. [D2/Pursued]',
      'If you agree: Servants prepare the feast.',
      'Roll one die:',
      '* 1-3: You regret the hasty match. [D1/W+1 (Max: Respectable)/Married]',
      '* 4+: The union brings joy to both houses. [D2/W+1 (Max: Respectable)/Married]',
    ]);

    expect(blocks).toHaveLength(4);
    expect(blocks[0]).toEqual({
      kind: 'prose',
      text: 'You may agree to the match, or refuse:',
      rewards: [],
    });
    expect(blocks[1]).toEqual({
      kind: 'conditional',
      label: 'If you refuse',
      text: 'The suitor storms out of the hall.',
      rewards: ['D2', 'Pursued'],
    });
    expect(blocks[2]).toEqual({
      kind: 'conditional',
      label: 'If you agree',
      text: 'Servants prepare the feast.',
      rewards: [],
    });
    expect(blocks[3]).toEqual({
      kind: 'roll-group',
      prompt: {
        kind: 'roll-prompt',
        text: 'Roll one die:',
        dieCount: 1,
        hasModifierHint: false,
      },
      options: [
        {
          kind: 'roll-option',
          badge: '1–3',
          range: { min: 1, max: 3 },
          text: 'You regret the hasty match.',
          rewards: ['D1', 'W+1 (Max: Respectable)', 'Married'],
        },
        {
          kind: 'roll-option',
          badge: '4+',
          range: { min: 4, max: Infinity },
          text: 'The union brings joy to both houses.',
          rewards: ['D2', 'W+1 (Max: Respectable)', 'Married'],
        },
      ],
    });
  });

  it('detects 2d6 prompts with modifier hints and groups Destiny Die lines', () => {
    const twoDiceBlocks = groupParagraphBlocks([
      'Roll two dice, adding one each for Wisdom and Storytelling:',
      '❖ 2–7: Nobody believes the rumor. [S1/Scorned]',
      '❖ 8+: The whole court applauds. [D2/S1/Respected]',
    ]);
    expect(twoDiceBlocks).toHaveLength(1);
    expect(twoDiceBlocks[0]).toMatchObject({
      kind: 'roll-group',
      prompt: { dieCount: 2, hasModifierHint: true },
    });

    const destinyBlocks = groupParagraphBlocks([
      'Minus (−): Go to 1271',
      'Blank (0): Go to 1272',
      'Plus (+): Go to 1273',
    ]);
    expect(destinyBlocks).toEqual([
      {
        kind: 'destiny-group',
        options: [
          { kind: 'destiny-option', symbol: '−', label: 'Minus', text: 'Go to 1271', rewards: [] },
          { kind: 'destiny-option', symbol: '0', label: 'Blank', text: 'Go to 1272', rewards: [] },
          { kind: 'destiny-option', symbol: '+', label: 'Plus', text: 'Go to 1273', rewards: [] },
        ],
      },
    ]);
  });
});
