import { describe, expect, it } from 'vitest';
import type { TalesDataset } from '@book-of-tales/core';
import {
  extractArabianExtras,
  filterMatrixRows,
  getSortedEncounterTables,
  getSortedReactionMatrices,
  matchEncounterToMatrixRow,
  resolveMatrixParagraph,
  rollEncounterTableValue,
  type ReactionMatrix,
} from './arabianMatrices';

const BASE_DATASET: TalesDataset = {
  meta: {
    gameId: 'arabian',
    title: 'Synthetic Dataset',
    source: 'sample',
    entryCount: 1,
    generatedAt: '2026-01-01T00:00:00.000Z',
  },
  entries: {
    '1': {
      id: '1',
      page: 1,
      paragraphs: ['Harbor lanterns glow in the dusk.'],
      choices: [],
      outcomes: [],
    },
  },
};

describe('arabianMatrices', () => {
  it('extracts valid extras and rejects missing or malformed extras', () => {
    expect(extractArabianExtras(BASE_DATASET)).toBeNull();
    expect(
      extractArabianExtras({
        ...BASE_DATASET,
        extras: { encounterTables: 'bad', reactionMatrices: 123 },
      }),
    ).toBeNull();

    const populated: TalesDataset = {
      ...BASE_DATASET,
      extras: {
        encounterTables: {
          '10': {
            id: '10',
            kind: 'encounter',
            rows: [{ roll: 1, label: 'Quiet Caravan', matrix: 'B' }],
          },
          '2': {
            id: '2',
            kind: 'adjective',
            matrix: 'A',
            rows: [{ roll: 1, label: 'Kind', matrix: 'A' }],
          },
        },
        reactionMatrices: {
          B: {
            id: 'B',
            actions: ['Greet', 'Hide'],
            rows: [{ label: 'Quiet Caravan', cells: [1, null] }],
          },
          A: {
            id: 'A',
            actions: ['Ask'],
            rows: [{ label: 'Kind', cells: [42] }],
          },
        },
      },
    };

    const extras = extractArabianExtras(populated);
    expect(extras).not.toBeNull();
    expect(getSortedEncounterTables(extras!.encounterTables).map((t) => t.id)).toEqual([
      '2',
      '10',
    ]);
    expect(getSortedReactionMatrices(extras!.reactionMatrices).map((m) => m.id)).toEqual([
      'A',
      'B',
    ]);
  });

  it('matches encounter labels to matrix rows across all 4 matching tiers', () => {
    const matrix: ReactionMatrix = {
      id: 'M',
      actions: ['Act'],
      rows: [
        { label: 'Wandering Sage', cells: [1] },
        { label: 'Lonely', cells: [2] },
        { label: 'Wealth', cells: [3] },
        { label: 'Practical Trickster', cells: [4] },
      ],
    };

    // Tier 1: exact normalized match
    expect(matchEncounterToMatrixRow(matrix, 'wandering sage')).toBe(0);
    // Tier 2: longest word-boundary prefix match
    expect(matchEncounterToMatrixRow(matrix, 'Lonely Traveler')).toBe(1);
    // Tier 3: stem prefix match on first word (>= 4 chars)
    expect(matchEncounterToMatrixRow(matrix, 'Wealthy Peddler')).toBe(2);
    // Tier 4: initial abbreviation + second word token
    expect(matchEncounterToMatrixRow(matrix, "P'Trickster Guide")).toBe(3);
    // No match returns null
    expect(matchEncounterToMatrixRow(matrix, 'Uncharted Comet')).toBeNull();
  });

  it('filters matrix rows preserving original indices', () => {
    const rows = [
      { label: 'Silver Falcon', cells: [1] },
      { label: 'Copper Lamp', cells: [2] },
      { label: 'Crimson Falcon', cells: [3] },
    ];
    expect(filterMatrixRows(rows, 'falcon')).toEqual([
      { row: rows[0], index: 0 },
      { row: rows[2], index: 2 },
    ]);
    expect(filterMatrixRows(rows, '')).toHaveLength(3);
  });

  it('clamps encounter table rolls between 1 and 12 and shifts paragraphs by Destiny Die', () => {
    expect(rollEncounterTableValue(6, -4, 1)).toEqual({
      dieRoll: 1,
      modifier: -4,
      clampedRoll: 1,
    });
    expect(rollEncounterTableValue(6, 5, 4)).toEqual({
      dieRoll: 4,
      modifier: 5,
      clampedRoll: 9,
    });
    expect(rollEncounterTableValue(12, 3, 11)).toEqual({
      dieRoll: 11,
      modifier: 3,
      clampedRoll: 12,
    });

    expect(resolveMatrixParagraph(42, '-')).toBe(41);
    expect(resolveMatrixParagraph(42, '0')).toBe(42);
    expect(resolveMatrixParagraph(42, '+')).toBe(43);
  });
});
