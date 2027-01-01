import type { TalesDataset } from '@book-of-tales/core';
import { describe, expect, it } from 'vitest';
import {
  extractSkillsFromOutcomeLabel,
  findMasterSkillsForMatrixBase,
} from './masterSkills';

function makeDataset(): TalesDataset {
  return {
    meta: {
      gameId: 'arabian',
      title: 'Synthetic Master Skills',
      source: 'extracted',
      entryCount: 3,
      generatedAt: '2026-01-01T00:00:00Z',
    },
    entries: {
      '327': {
        id: '327',
        page: 1,
        paragraphs: ['Entry 327.'],
        choices: [],
        outcomes: [
          { id: 'a', label: 'No Skill', body: [], rewards: [], crossReferences: [] },
          {
            id: 'b',
            badge: 'Mandatory',
            label: 'Luck, Appearance (mandatory)',
            body: [],
            rewards: [],
            crossReferences: [],
          },
          {
            id: 'c',
            label: 'Magic Lamp',
            body: [],
            rewards: [],
            crossReferences: [],
          },
        ],
      },
      '328': {
        id: '328',
        page: 1,
        paragraphs: ['Entry 328.'],
        choices: [],
        outcomes: [
          { id: 'a', label: 'No Skill', body: [], rewards: [], crossReferences: [] },
          {
            id: 'b',
            label: 'Acting and Disguise or Stealth and Stealing',
            body: [],
            rewards: [],
            crossReferences: [],
          },
          {
            id: 'c',
            label: 'Seeking Wisdom',
            body: [],
            rewards: [],
            crossReferences: [],
          },
          {
            id: 'd',
            label: 'Accursed, Envious (all mandatory)',
            body: [],
            rewards: [],
            crossReferences: [],
          },
        ],
      },
      '329': {
        id: '329',
        page: 1,
        paragraphs: ['Entry 329.'],
        choices: [],
        outcomes: [
          {
            id: 'a',
            label: 'Appearance',
            body: [],
            rewards: [],
            crossReferences: [],
          },
          {
            id: 'b',
            label: 'Magic Saddlebags, Protective Talisman',
            body: [],
            rewards: [],
            crossReferences: [],
          },
        ],
      },
    },
  };
}

describe('extractSkillsFromOutcomeLabel', () => {
  it('extracts skills with "and", "or", and strips mandatory qualifiers', () => {
    expect(extractSkillsFromOutcomeLabel('Luck, Appearance (mandatory)')).toEqual([
      'Luck',
      'Appearance',
    ]);
    expect(
      extractSkillsFromOutcomeLabel('Acting and Disguise or Stealth and Stealing'),
    ).toEqual(['Acting and Disguise', 'Stealth and Stealing']);
    expect(extractSkillsFromOutcomeLabel('Courtly Graces (talent)')).toEqual([
      'Courtly Graces',
    ]);
  });

  it('rejects non-skill headings, treasures, statuses, and quests', () => {
    expect(extractSkillsFromOutcomeLabel('No Skill')).toEqual([]);
    expect(extractSkillsFromOutcomeLabel('Magic Lamp')).toEqual([]);
    expect(extractSkillsFromOutcomeLabel('Magic Saddlebags')).toEqual([]);
    expect(extractSkillsFromOutcomeLabel('Protective Talisman')).toEqual([]);
    expect(extractSkillsFromOutcomeLabel('Seeking Wisdom')).toEqual([]);
    expect(extractSkillsFromOutcomeLabel('Accursed, Envious (all mandatory)')).toEqual([]);
  });
});

describe('findMasterSkillsForMatrixBase', () => {
  it('groups skills alphabetically across N-1, N, and N+1 with sorted paragraph IDs', () => {
    const dataset = makeDataset();
    expect(findMasterSkillsForMatrixBase(dataset, 328)).toEqual([
      { skill: 'Acting and Disguise', paragraphIds: ['328'] },
      { skill: 'Appearance', paragraphIds: ['327', '329'] },
      { skill: 'Luck', paragraphIds: ['327'] },
      { skill: 'Stealth and Stealing', paragraphIds: ['328'] },
    ]);
  });

  it('returns an empty array when candidate entries are missing or have no skills', () => {
    const dataset = makeDataset();
    expect(findMasterSkillsForMatrixBase(dataset, 900)).toEqual([]);
  });
});
