import type { TalesDataset } from '@book-of-tales/core';
import { describe, expect, it } from 'vitest';
import {
  applyAnniversary40Overlay,
  extractAnniversary40,
  hasAnniversary40,
  hasAnniversary40RulesReference,
} from './anniversary40';
import { extractArabianExtras } from './arabianMatrices';

function makeBaseDataset(): TalesDataset {
  return {
    meta: {
      gameId: 'arabian',
      title: 'Synthetic Base',
      source: 'extracted',
      entryCount: 1,
      generatedAt: '2026-01-01T00:00:00Z',
    },
    entries: {
      '174': {
        id: '174',
        page: 1,
        paragraphs: ['Base paragraph.'],
        choices: [],
        outcomes: [],
      },
    },
    extras: {
      encounterTables: {
        '1': {
          id: '1',
          kind: 'encounter',
          rows: [{ roll: 1, label: 'Merchant', matrix: 'B' }],
        },
      },
      reactionMatrices: {
        B: {
          id: 'B',
          actions: ['Bargain', 'Attack'],
          rows: [{ label: 'Doomed', cells: [300, 999] }],
        },
        I: {
          id: 'I',
          actions: ['Honor', 'Attack'],
          rows: [{ label: 'Malicious', cells: [400, 888] }],
        },
      },
      anniversary40: {
        entries: {
          '1300': {
            id: '1300',
            page: 4,
            paragraphs: ['Anniversary entry 1300.'],
            choices: [],
            outcomes: [],
          },
          '2701': {
            id: '2701',
            page: 5,
            paragraphs: ['Anniversary entry 2701.'],
            choices: [],
            outcomes: [],
          },
        },
        encounterTables: {
          '89': {
            id: '89',
            kind: 'adjective',
            matrix: 'P',
            rows: [{ roll: 1, label: 'Cunning', matrix: 'P' }],
          },
        },
        reactionMatrices: {
          P: {
            id: 'P',
            actions: ['Rob'],
            rows: [{ label: 'Cunning', cells: [2701] }],
          },
        },
        matrixOverrides: {
          B: [{ row: 'Doomed', action: 'Attack', paragraph: 1300 }],
          I: [{ row: 'Malicious', action: 'Attack', paragraph: 1303 }],
        },
        rules: {
          title: '40th Anniversary Rules',
          intro: 'Updated rules summary.',
          goldenRule: 'Use what adds joy.',
          sections: [
            {
              heading: 'Secret Goals',
              body: ['Sliding scale by player count.'],
              table: {
                headers: ['Players', 'Points'],
                rows: [['2', '20']],
              },
            },
          ],
        },
      },
    },
  };
}

describe('anniversary40 overlay', () => {
  it('detects and extracts valid anniversary40 payloads', () => {
    const base = makeBaseDataset();
    expect(hasAnniversary40(base)).toBe(true);
    const parsed = extractAnniversary40(base);
    expect(parsed).not.toBeNull();
    expect(Object.keys(parsed?.entries ?? {})).toEqual(['1300', '2701']);
    expect(parsed?.rules?.title).toBe('40th Anniversary Rules');
  });

  it('returns the raw dataset completely untouched when disabled (default 2009 mode)', () => {
    const base = makeBaseDataset();
    const result = applyAnniversary40Overlay(base, false);
    expect(result).toBe(base);
    expect(result.entries['1300']).toBeUndefined();
    expect(result.entries['2701']).toBeUndefined();
    const extras = extractArabianExtras(result);
    expect(Object.keys(extras?.encounterTables ?? {})).toEqual(['1']);
    expect(Object.keys(extras?.reactionMatrices ?? {})).toEqual(['B', 'I']);
    expect(extras?.reactionMatrices.B.rows[0].cells[1]).toBe(999);
    expect(extras?.reactionMatrices.I.rows[0].cells[1]).toBe(888);
  });

  it('merges entries, tables, matrices, and overrides without mutating the raw dataset when enabled', () => {
    const base = makeBaseDataset();
    const merged = applyAnniversary40Overlay(base, true);

    expect(merged.meta.entryCount).toBe(3);
    expect(merged.entries['174']).toBeDefined();
    expect(merged.entries['1300']).toBeDefined();
    expect(merged.entries['2701']).toBeDefined();

    const extras = extractArabianExtras(merged);
    expect(Object.keys(extras?.encounterTables ?? {})).toEqual(['1', '89']);
    expect(Object.keys(extras?.reactionMatrices ?? {})).toEqual(['B', 'I', 'P']);
    expect(extras?.reactionMatrices.B.rows[0].cells[1]).toBe(1300);
    expect(extras?.reactionMatrices.I.rows[0].cells[1]).toBe(1303);
    expect(extractAnniversary40(merged)?.rules?.sections).toHaveLength(1);

    // Original base dataset stays strictly unmutated
    expect(base.meta.entryCount).toBe(1);
    expect(base.entries['1300']).toBeUndefined();
    const baseExtras = extractArabianExtras(base);
    expect(baseExtras?.reactionMatrices.B.rows[0].cells[1]).toBe(999);
    expect(baseExtras?.reactionMatrices.I.rows[0].cells[1]).toBe(888);
  });

  it('extracts valid statusCards, filters malformed ones, and detects rules reference availability', () => {
    const base = makeBaseDataset();
    expect(hasAnniversary40RulesReference(base)).toBe(true);

    const withStatus = {
      ...base,
      extras: {
        ...base.extras,
        anniversary40: {
          ...(base.extras?.anniversary40 as Record<string, unknown>),
          statusCards: [
            {
              name: 'Sample Status',
              flavor: 'Synthetic flavor.',
              effect: ['Effect text.'],
              toLose: ['Lose text.'],
            },
            {
              name: 123,
              flavor: 'Malformed entry.',
              effect: [],
              toLose: [],
            },
          ],
        },
      },
    } as TalesDataset;

    const parsed = extractAnniversary40(withStatus);
    expect(parsed?.statusCards).toHaveLength(1);
    expect(parsed?.statusCards?.[0].name).toBe('Sample Status');
    expect(hasAnniversary40RulesReference(withStatus)).toBe(true);

    const noRef = {
      ...base,
      extras: {
        ...base.extras,
        anniversary40: {
          entries: {
            '1300': {
              id: '1300',
              page: 4,
              paragraphs: ['Only an entry.'],
              choices: [],
              outcomes: [],
            },
          },
        },
      },
    } as TalesDataset;
    expect(hasAnniversary40(noRef)).toBe(true);
    expect(hasAnniversary40RulesReference(noRef)).toBe(false);
  });
});
