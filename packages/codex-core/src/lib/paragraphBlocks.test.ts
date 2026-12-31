import { describe, expect, it } from 'vitest';
import {
  extractInlineRewards,
  extractLeadingHeading,
  extractMatchedChoiceOutcomes,
  groupParagraphBlocks,
  parseRollRange,
  stripTrailingChoiceDestination,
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

  it('extracts ALL-CAPS leading headings only when appropriate', () => {
    expect(
      extractLeadingHeading([
        'SUNKEN CITADEL',
        'Merchants whisper about a hidden harbor beneath the dunes.',
      ]),
    ).toEqual({
      title: 'SUNKEN CITADEL',
      bodyParagraphs: ['Merchants whisper about a hidden harbor beneath the dunes.'],
    });

    expect(
      extractLeadingHeading(
        ['SUNKEN CITADEL', 'Body paragraph.'],
        'Existing Banner Title',
      ),
    ).toEqual({
      title: 'Existing Banner Title',
      bodyParagraphs: ['SUNKEN CITADEL', 'Body paragraph.'],
    });

    expect(
      extractLeadingHeading([
        'A lone caravan arrives at the gate.',
        'You greet the travelers.',
      ]),
    ).toEqual({
      title: undefined,
      bodyParagraphs: [
        'A lone caravan arrives at the gate.',
        'You greet the travelers.',
      ],
    });

    expect(extractLeadingHeading(['SUNKEN CITADEL'])).toEqual({
      title: undefined,
      bodyParagraphs: ['SUNKEN CITADEL'],
    });
  });

  it('groups numbered choice options while keeping If-you conditionals intact', () => {
    const choiceBlocks = groupParagraphBlocks([
      'You may (Choose one):',
      'choice 1: Inspect the bronze astrolabe.',
      'choice 2: Barter with the spice merchant. [D1]',
      'choice 3: Slip quietly down the lantern alley.',
    ]);

    expect(choiceBlocks).toEqual([
      {
        kind: 'choice-group',
        prompt: 'You may (Choose one):',
        options: [
          {
            kind: 'choice-option',
            number: '1',
            label: 'Choice 1',
            text: 'Inspect the bronze astrolabe.',
            rewards: [],
          },
          {
            kind: 'choice-option',
            number: '2',
            label: 'Choice 2',
            text: 'Barter with the spice merchant.',
            rewards: ['D1'],
          },
          {
            kind: 'choice-option',
            number: '3',
            label: 'Choice 3',
            text: 'Slip quietly down the lantern alley.',
            rewards: [],
          },
        ],
      },
    ]);

    const conditionalBlocks = groupParagraphBlocks([
      'You may rest or march onward:',
      'If you rest: Restore your strength before dawn.',
      'If you march: Cross the ridge by moonlight.',
    ]);
    expect(conditionalBlocks).toHaveLength(3);
    expect(conditionalBlocks[0].kind).toBe('prose');
    expect(conditionalBlocks[1].kind).toBe('conditional');
    expect(conditionalBlocks[2].kind).toBe('conditional');
  });

  it('matches trailing choices to spoiler-protected outcomes 1-to-1', () => {
    const paragraphs = [
      'A veiled astronomer beckons from the observatory roof.',
      'You may (Choose one and roll the Destiny Die):',
      'choice 1: Peer through the brass telescope.',
      'choice 2: Ask about the comet omen.',
      'choice 3: Leave a silver coin and depart.',
    ];
    const outcomes = [
      { id: 'c1', label: 'Choice 1' },
      { id: 'c2', label: 'Choice 2' },
      { id: 'c3', label: 'Choice 3' },
    ];

    expect(extractMatchedChoiceOutcomes(paragraphs, outcomes)).toEqual({
      narrativeParagraphs: ['A veiled astronomer beckons from the observatory roof.'],
      choicePrompt: 'You may (Choose one and roll the Destiny Die):',
      choiceMetaByOutcomeId: {
        c1: { number: '1', description: 'Peer through the brass telescope.', rewards: [] },
        c2: { number: '2', description: 'Ask about the comet omen.', rewards: [] },
        c3: { number: '3', description: 'Leave a silver coin and depart.', rewards: [] },
      },
    });

    expect(
      extractMatchedChoiceOutcomes(paragraphs, [
        { id: 's1', label: 'Bargain' },
        { id: 's2', label: 'Stealth' },
      ]),
    ).toBeNull();
  });

  it('strips redundant trailing choice destinations matching targetId', () => {
    expect(
      stripTrailingChoiceDestination(
        'Observe the house to see who comes and goes go to paragraph SQ103',
        'SQ103',
      ),
    ).toBe('Observe the house to see who comes and goes');
    expect(
      stripTrailingChoiceDestination(
        'If your Quest score is 4 or less, go to paragraph SQ729.',
        'SQ729',
      ),
    ).toBe('If your Quest score is 4 or less');
    expect(
      stripTrailingChoiceDestination('Follow the caravan (1234)', '1234'),
    ).toBe('Follow the caravan');
    expect(
      stripTrailingChoiceDestination(
        'When you enter this space again, go to SQ1104',
        'SQ1104',
      ),
    ).toBe('When you enter this space again, go to SQ1104');
    expect(
      stripTrailingChoiceDestination('Go to paragraph SQ102', 'SQ102'),
    ).toBe('Go to paragraph SQ102');
  });
});
