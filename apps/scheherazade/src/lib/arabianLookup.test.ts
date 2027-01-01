import type { TalesDataset } from '@book-of-tales/core';
import { describe, expect, it } from 'vitest';
import { applyAnniversary40Overlay } from './anniversary40';
import { resolveArabianLookupAction } from './arabianLookup';

function makeDataset(): TalesDataset {
  return {
    meta: {
      gameId: 'arabian',
      title: 'Synthetic Dataset',
      source: 'extracted',
      entryCount: 1,
      generatedAt: '2026-01-01T00:00:00Z',
    },
    entries: {
      '174': {
        id: '174',
        page: 1,
        paragraphs: ['Sample entry.'],
        choices: [],
        outcomes: [],
      },
    },
    extras: {
      encounterTables: {
        '4': {
          id: '4',
          kind: 'encounter',
          rows: [
            { roll: 1, label: 'Alpha', matrix: 'L' },
            { roll: 2, label: 'Beta', matrix: 'D' },
          ],
        },
        '88': {
          id: '88',
          kind: 'adjective',
          matrix: 'B',
          rows: [{ roll: 1, label: 'Kindly', matrix: 'B' }],
        },
      },
      reactionMatrices: {
        B: {
          id: 'B',
          actions: ['Aid'],
          rows: [{ label: 'Kindly', cells: [174] }],
        },
        N: {
          id: 'N',
          actions: ['Examine'],
          rows: [{ label: 'Wonder', cells: [174] }],
        },
      },
      anniversary40: {
        entries: {},
        encounterTables: {
          '89': {
            id: '89',
            kind: 'adjective',
            matrix: 'P',
            rows: [{ roll: 1, label: 'Cunning', matrix: 'P' }],
          },
          '104': {
            id: '104',
            kind: 'adjective',
            matrix: 'Q',
            rows: [{ roll: 1, label: 'Whirling', matrix: 'Q' }],
          },
        },
        reactionMatrices: {
          P: {
            id: 'P',
            actions: ['Bargain'],
            rows: [{ label: 'Cunning', cells: [174] }],
          },
          Q: {
            id: 'Q',
            actions: ['Honor'],
            rows: [{ label: 'Whirling', cells: [174] }],
          },
        },
        matrixOverrides: {},
      },
    },
  };
}

describe('resolveArabianLookupAction', () => {
  it('resolves numeric encounter tables and normalizes leading zeros and Table prefix', () => {
    const dataset = makeDataset();
    expect(resolveArabianLookupAction('04', dataset)).toEqual({
      toolId: 'encounter-matrix',
      payload: { tab: 'tables', tableId: '4' },
      badge: 'Table 4',
      label: 'Encounter Chart · Matrices D, L',
    });
    expect(resolveArabianLookupAction('88', dataset)).toEqual({
      toolId: 'encounter-matrix',
      payload: { tab: 'tables', tableId: '88' },
      badge: 'Table 88',
      label: 'Encounter Table · Matrix B',
    });
    expect(resolveArabianLookupAction('Table 4', dataset)?.payload).toEqual({
      tab: 'tables',
      tableId: '4',
    });
  });

  it('resolves reaction matrix letters case-insensitively and with Matrix prefix', () => {
    const dataset = makeDataset();
    expect(resolveArabianLookupAction('n', dataset)).toEqual({
      toolId: 'encounter-matrix',
      payload: { tab: 'matrices', matrixId: 'N' },
      badge: 'Matrix N',
      label: 'Reaction Matrix · 1 rows',
    });
    expect(resolveArabianLookupAction('Matrix B', dataset)?.payload).toEqual({
      tab: 'matrices',
      matrixId: 'B',
    });
  });

  it('returns null for paragraphs, unknown tables/matrices, and Solo Quest IDs', () => {
    const dataset = makeDataset();
    expect(resolveArabianLookupAction('174', dataset)).toBeNull();
    expect(resolveArabianLookupAction('999', dataset)).toBeNull();
    expect(resolveArabianLookupAction('Z', dataset)).toBeNull();
    expect(resolveArabianLookupAction('SQ101', dataset)).toBeNull();
  });

  it('resolves 40th Anniversary tables and matrices only when overlaid', () => {
    const base = makeDataset();
    expect(resolveArabianLookupAction('89', base)).toBeNull();
    expect(resolveArabianLookupAction('Table 104', base)).toBeNull();
    expect(resolveArabianLookupAction('P', base)).toBeNull();
    expect(resolveArabianLookupAction('Q', base)).toBeNull();

    const overlaid = applyAnniversary40Overlay(base, true);
    expect(resolveArabianLookupAction('89', overlaid)?.payload).toEqual({
      tab: 'tables',
      tableId: '89',
    });
    expect(resolveArabianLookupAction('Table 104', overlaid)?.payload).toEqual({
      tab: 'tables',
      tableId: '104',
    });
    expect(resolveArabianLookupAction('p', overlaid)?.payload).toEqual({
      tab: 'matrices',
      matrixId: 'P',
    });
    expect(resolveArabianLookupAction('Q', overlaid)?.payload).toEqual({
      tab: 'matrices',
      matrixId: 'Q',
    });
  });
});
