import type { TaleEntry } from '@book-of-tales/core';
import { describe, expect, it } from 'vitest';
import {
  applyReplaceOtherToEntry,
  getEncounterEntityGender,
  replaceMasculineWithFemininePronouns,
  replaceTheOtherInText,
  resolveEncounterEntity,
} from './replaceOther';

describe('resolveEncounterEntity', () => {
  it('strips matched adjective prefix from encounter tables 1–83', () => {
    expect(
      resolveEncounterEntity({
        matrixId: 'L',
        matrixRowLabel: 'Lost',
        encounterOriginLabel: 'Lost Merchant',
        encounterTableKind: 'encounter',
      }),
    ).toEqual({ entity: 'Merchant', displayLabel: 'Lost Merchant' });

    expect(
      resolveEncounterEntity({
        matrixId: 'D',
        matrixRowLabel: 'Wealth',
        encounterOriginLabel: 'Wealthy Ne’er-do-well',
        encounterTableKind: 'encounter',
      }),
    ).toEqual({ entity: 'Ne’er-do-well', displayLabel: 'Wealthy Ne’er-do-well' });

    expect(
      resolveEncounterEntity({
        matrixId: 'O',
        matrixRowLabel: 'Practical Joker',
        encounterOriginLabel: 'P’Joker Enchantress',
        encounterTableKind: 'encounter',
      }),
    ).toEqual({ entity: 'Enchantress', displayLabel: 'P’Joker Enchantress' });
  });

  it('preserves compound encounter labels like Rock Slide and Blind Man', () => {
    expect(
      resolveEncounterEntity({
        matrixId: 'F',
        matrixRowLabel: 'Rock',
        encounterOriginLabel: 'Rock Slide',
        encounterTableKind: 'encounter',
      }),
    ).toEqual({ entity: 'Rock Slide', displayLabel: 'Rock Slide' });

    expect(
      resolveEncounterEntity({
        matrixId: 'I',
        matrixRowLabel: 'Blind',
        encounterOriginLabel: 'Blind Man',
        encounterTableKind: 'encounter',
      }),
    ).toEqual({ entity: 'Blind Man', displayLabel: 'Blind Man' });
  });

  it('resolves fixed-entity Matrices P and Q and direct Matrix N rows', () => {
    expect(
      resolveEncounterEntity({
        matrixId: 'P',
        matrixRowLabel: 'Cunning',
        encounterOriginLabel: 'Cunning',
        encounterTableKind: 'adjective',
      }),
    ).toEqual({ entity: 'Merchant', displayLabel: 'Cunning Merchant' });

    expect(
      resolveEncounterEntity({
        matrixId: 'Q',
        matrixRowLabel: 'Whirling',
        encounterOriginLabel: null,
        encounterTableKind: null,
      }),
    ).toEqual({ entity: 'Dervish', displayLabel: 'Whirling Dervish' });

    expect(
      resolveEncounterEntity({
        matrixId: 'N',
        matrixRowLabel: 'Barber',
        encounterOriginLabel: null,
        encounterTableKind: null,
      }),
    ).toEqual({ entity: 'Barber', displayLabel: 'Barber' });
  });

  it('returns null when only an adjective is known', () => {
    expect(
      resolveEncounterEntity({
        matrixId: 'B',
        matrixRowLabel: 'Kindly',
        encounterOriginLabel: 'Kindly',
        encounterTableKind: 'adjective',
      }),
    ).toBeNull();

    expect(
      resolveEncounterEntity({
        matrixId: 'L',
        matrixRowLabel: 'Lost',
        encounterOriginLabel: null,
        encounterTableKind: null,
      }),
    ).toBeNull();
  });
});

describe('replaceTheOtherInText', () => {
  it('replaces plain and possessive forms while preserving capitalization', () => {
    expect(
      replaceTheOtherInText(
        "The other smiles. You take the other's hand and greet the other.",
        'Merchant',
      ),
    ).toBe(
      "The Merchant smiles. You take the Merchant's hand and greet the Merchant.",
    );

    expect(
      replaceTheOtherInText('You study the other’s face.', 'Enchantress'),
    ).toBe('You study the Enchantress’ face.');
  });

  it('leaves idioms, common nouns, plural others, and another untouched', () => {
    const sample =
      'On the other hand, the other ship sailed to the other side while the others watched another rider.';
    expect(replaceTheOtherInText(sample, 'Merchant')).toBe(sample);
  });
});

describe('applyReplaceOtherToEntry', () => {
  it('substitutes prose fields without mutating original entry or metadata', () => {
    const base: TaleEntry = {
      id: '328',
      page: 1,
      title: 'Speaking to the other',
      condition: 'If the other agrees',
      paragraphs: ['On your words, the other pauses.'],
      choices: [{ text: 'Warn the other', targetId: '329' }],
      skillPrompt: 'Ask the other for aid:',
      outcomes: [
        {
          id: 'o1',
          badge: 'No Skill',
          label: 'The other',
          body: ["The other's tale is brief."],
          rewards: ['S1'],
          crossReferences: ['329'],
        },
      ],
    };

    const result = applyReplaceOtherToEntry(base, 'Merchant');
    expect(result.changed).toBe(true);
    expect(result.entry.title).toBe('Speaking to the Merchant');
    expect(result.entry.condition).toBe('If the Merchant agrees');
    expect(result.entry.paragraphs).toEqual(['On your words, the Merchant pauses.']);
    expect(result.entry.choices[0].text).toBe('Warn the Merchant');
    expect(result.entry.skillPrompt).toBe('Ask the Merchant for aid:');
    expect(result.entry.outcomes[0].body).toEqual(["The Merchant's tale is brief."]);
    expect(result.entry.outcomes[0].label).toBe('The other');
    expect(result.entry.outcomes[0].rewards).toEqual(['S1']);
    expect(result.entry.outcomes[0].crossReferences).toEqual(['329']);

    // Original stays untouched
    expect(base.paragraphs[0]).toBe('On your words, the other pauses.');
  });

  it('returns changed=false and original reference when no substitutions occur', () => {
    const base: TaleEntry = {
      id: '100',
      page: 1,
      paragraphs: ['Nothing matches here, on the other hand.'],
      choices: [],
      outcomes: [],
    };
    const result = applyReplaceOtherToEntry(base, 'Merchant');
    expect(result.changed).toBe(false);
    expect(result.entry).toBe(base);
  });

  it('swaps masculine pronouns across intro and outcomes when replacing "the other" with a female entity', () => {
    const entry236Like: TaleEntry = {
      id: '236',
      page: 1,
      paragraphs: [
        'The other is quite taken by your humility. "There is a legend I know," he says.',
      ],
      choices: [],
      outcomes: [
        {
          id: 'o1',
          label: 'No Skill',
          body: ['You find the tale delightful, but leave him to his thoughts.'],
          rewards: [],
          crossReferences: [],
        },
        {
          id: 'o2',
          label: 'Scholarship, Storytelling',
          body: ['The tale he tells enables you to find the kingdom.'],
          rewards: ['D1'],
          crossReferences: [],
        },
      ],
    };

    const princess = applyReplaceOtherToEntry(entry236Like, 'Princess');
    expect(princess.changed).toBe(true);
    expect(princess.entry.paragraphs[0]).toBe(
      'The Princess is quite taken by your humility. "There is a legend I know," she says.',
    );
    expect(princess.entry.outcomes[0].body[0]).toBe(
      'You find the tale delightful, but leave her to her thoughts.',
    );
    expect(princess.entry.outcomes[1].body[0]).toBe(
      'The tale she tells enables you to find the kingdom.',
    );

    const merchant = applyReplaceOtherToEntry(entry236Like, 'Merchant');
    expect(merchant.changed).toBe(true);
    expect(merchant.entry.paragraphs[0]).toContain('he says.');
    expect(merchant.entry.outcomes[1].body[0]).toContain('he tells');
  });

  it('does not swap pronouns for female entities when "the other" is absent', () => {
    const noOther: TaleEntry = {
      id: '500',
      page: 1,
      paragraphs: ['A guard steps forward and says he knows the way.'],
      choices: [],
      outcomes: [],
    };
    const result = applyReplaceOtherToEntry(noOther, 'Princess');
    expect(result.changed).toBe(false);
    expect(result.entry).toBe(noOther);
  });
});

describe('getEncounterEntityGender', () => {
  it('identifies all female entities including apostrophe variants and Gooleh', () => {
    for (const name of [
      'Princess',
      'Maiden',
      'Enchantress',
      'Hag',
      "'Efreeteh",
      '‘Efreeteh',
      '’Efreeteh',
      'Gooleh',
    ]) {
      expect(getEncounterEntityGender(name)).toBe('female');
    }
  });

  it('defaults male, ambiguous, and non-human entities to default', () => {
    for (const name of [
      '’Efreet',
      'Prince',
      'Merchant',
      'Beggar',
      'Wizard',
      'Dervish',
      'Rock Slide',
    ]) {
      expect(getEncounterEntityGender(name)).toBe('default');
    }
  });
});

describe('replaceMasculineWithFemininePronouns', () => {
  it('swaps he/him/his/hers/himself, contractions, and preserves capitalization safely', () => {
    expect(
      replaceMasculineWithFemininePronouns(
        "He laughs to himself. He's sure he’ll win; he'd said the prize is his. Give him his cloak.",
      ),
    ).toBe(
      "She laughs to herself. She's sure she’ll win; she'd said the prize is hers. Give her her cloak.",
    );

    expect(
      replaceMasculineWithFemininePronouns('Here the history of this theme stayed with them.'),
    ).toBe('Here the history of this theme stayed with them.');
  });
});
