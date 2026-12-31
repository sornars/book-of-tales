import { describe, expect, it } from 'vitest';
import type { TalesDataset } from '@book-of-tales/core';
import {
  extractSoloQuests,
  findQuestForEntryId,
  getQuestEndingsIds,
} from './soloQuests';

const SAMPLE_SOLO_DATASET: TalesDataset = {
  meta: {
    gameId: 'arabian',
    title: 'Sample Solo',
    source: 'extracted',
    entryCount: 1,
    generatedAt: '2026-01-01T00:00:00.000Z',
  },
  entries: {},
  extras: {
    soloQuests: [
      {
        number: 1,
        title: 'First Quest',
        startPage: 4,
        startEntryId: 'SQ100',
        endingsEntryId: 'SQ126',
        deathEntryId: 'SQ199',
        milestones: [{ number: 1, entryId: 'SQ101' }],
      },
      {
        number: 12,
        title: 'Split Endings Quest',
        startPage: 116,
        startEntryId: 'SQ1200',
        endingsEntryId: 'SQ1251',
        endingsEntryIds: ['SQ1251', 'SQ1252'],
        deathEntryId: 'SQ1299',
        milestones: [{ number: 1, entryId: 'SQ1201' }],
      },
    ],
  },
};

describe('soloQuests helpers', () => {
  it('extracts solo quests from dataset extras', () => {
    expect(extractSoloQuests(SAMPLE_SOLO_DATASET)).toHaveLength(2);
    expect(
      extractSoloQuests({
        ...SAMPLE_SOLO_DATASET,
        extras: undefined,
      }),
    ).toEqual([]);
  });

  it('finds the owning quest for SQ entry IDs', () => {
    const quests = extractSoloQuests(SAMPLE_SOLO_DATASET);
    expect(findQuestForEntryId(quests, 'SQ101')?.number).toBe(1);
    expect(findQuestForEntryId(quests, 'sq1252')?.number).toBe(12);
    expect(findQuestForEntryId(quests, '174')).toBeNull();
  });

  it('returns single or multiple endings entry IDs', () => {
    const quests = extractSoloQuests(SAMPLE_SOLO_DATASET);
    expect(getQuestEndingsIds(quests[0])).toEqual(['SQ126']);
    expect(getQuestEndingsIds(quests[1])).toEqual(['SQ1251', 'SQ1252']);
  });
});
