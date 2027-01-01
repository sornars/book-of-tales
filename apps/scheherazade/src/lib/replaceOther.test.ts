import type { TaleEntry } from '@book-of-tales/core';
import { describe, expect, it } from 'vitest';
import {
  applyReplaceOtherToEntry,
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
});
