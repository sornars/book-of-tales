import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TalesDataset } from '../types/tale';
import {
  findNearestEntries,
  getTaleEntry,
  loadCodexWithOrigin,
  normalizeEntryId,
  searchEntriesById,
  searchTales,
  shouldAutoJump,
  tokenizeWithRefs,
} from './talesLoader';

const TEST_TALES: TalesDataset = {
  meta: {
    gameId: 'arthurian',
    title: 'Test Codex',
    source: 'sample',
    entryCount: 6,
    generatedAt: '2026-01-01T00:00:00.000Z',
  },
  entries: {
    '1000': {
      id: '1000',
      title: '1000 — Gate',
      page: 1,
      paragraphs: ['Begin at the gate (1001).'],
      choices: [{ text: 'Go on.', targetId: '1001' }],
      outcomes: [],
    },
    '1001': {
      id: '1001',
      title: '1001 — Ford',
      page: 2,
      paragraphs: ['Mist gathers by the ford.'],
      choices: [],
      outcomes: [],
    },
    '1003': {
      id: '1003',
      title: '1003 — Watchtower',
      page: 3,
      paragraphs: ['A stone watchtower.'],
      choices: [],
      outcomes: [],
    },
    '1035': {
      id: '1035',
      title: '1035 — Trial',
      page: 12,
      paragraphs: ['Test your steel.'],
      choices: [],
      outcomes: [],
    },
    '1236': {
      id: '1236',
      title: '1236 — Willows',
      page: 25,
      paragraphs: ['Whispering willows sway in the wind.'],
      choices: [],
      outcomes: [],
    },
    epilogue: {
      id: 'epilogue',
      title: 'Epilogue',
      page: 300,
      paragraphs: ['The tale concludes.'],
      choices: [],
      outcomes: [],
    },
  },
};

describe('normalizeEntryId', () => {
  it('trims whitespace and strips leading hash', () => {
    expect(normalizeEntryId('  #1035  ')).toBe('1035');
    expect(normalizeEntryId('1000')).toBe('1000');
  });

  it('normalizes epilogue case-insensitively', () => {
    expect(normalizeEntryId('Epilogue')).toBe('epilogue');
    expect(normalizeEntryId('#EPILOGUE')).toBe('epilogue');
  });
});

describe('getTaleEntry', () => {
  it('returns matching entry and blocks prototype-chain keys', () => {
    expect(getTaleEntry(TEST_TALES, '1000')?.id).toBe('1000');
    expect(getTaleEntry(TEST_TALES, 'toString')).toBeUndefined();
    expect(getTaleEntry(TEST_TALES, 'constructor')).toBeUndefined();
    expect(getTaleEntry(TEST_TALES, '__proto__')).toBeUndefined();
  });
});

describe('tokenizeWithRefs', () => {
  it('splits prose containing 4-digit parenthetical references', () => {
    const segments = tokenizeWithRefs('Follow the trail (1236) or return (1000) home.');
    expect(segments).toEqual([
      { type: 'text', value: 'Follow the trail ' },
      { type: 'ref', value: '(1236)', id: '1236' },
      { type: 'text', value: ' or return ' },
      { type: 'ref', value: '(1000)', id: '1000' },
      { type: 'text', value: ' home.' },
    ]);
  });

  it('ignores non-4-digit parenthetical numbers', () => {
    const segments = tokenizeWithRefs('Roll Sword & Shield (5) or Story Token (29).');
    expect(segments).toEqual([
      { type: 'text', value: 'Roll Sword & Shield (5) or Story Token (29).' },
    ]);
  });

  it('tokenizes unparenthesized Turn to references', () => {
    const segments = tokenizeWithRefs('Turn immediately to 1673.');
    expect(segments).toEqual([
      { type: 'text', value: 'Turn immediately to ' },
      { type: 'ref', value: '1673', id: '1673' },
      { type: 'text', value: '.' },
    ]);
  });
});

describe('shouldAutoJump', () => {
  const variableLengthDataset: TalesDataset = {
    meta: {
      gameId: 'arabian',
      title: 'Variable IDs',
      source: 'sample',
      entryCount: 4,
      generatedAt: '2026-01-01T00:00:00.000Z',
    },
    entries: {
      '12': { id: '12', page: 1, paragraphs: [], choices: [], outcomes: [] },
      '123': { id: '123', page: 2, paragraphs: [], choices: [], outcomes: [] },
      '1234': { id: '1234', page: 3, paragraphs: [], choices: [], outcomes: [] },
      '987': { id: '987', page: 4, paragraphs: [], choices: [], outcomes: [] },
    },
  };

  it('supports fixed-length mode', () => {
    expect(shouldAutoJump(TEST_TALES, '100', 'fixed-length', 4)).toBe(false);
    expect(shouldAutoJump(TEST_TALES, '1000', 'fixed-length', 4)).toBe(true);
    expect(shouldAutoJump(TEST_TALES, '9999', 'fixed-length', 4)).toBe(false);
  });

  it('supports unique-prefix mode for overlapping 1–4 digit entry IDs', () => {
    // '12' matches #12, #123, #1234 so it must wait
    expect(shouldAutoJump(variableLengthDataset, '12', 'unique-prefix')).toBe(false);
    // '123' matches #123 and #1234 so it must wait
    expect(shouldAutoJump(variableLengthDataset, '123', 'unique-prefix')).toBe(false);
    // '1234' and '987' have no longer prefix collisions
    expect(shouldAutoJump(variableLengthDataset, '1234', 'unique-prefix')).toBe(true);
    expect(shouldAutoJump(variableLengthDataset, '987', 'unique-prefix')).toBe(true);
  });

  it('never auto-jumps in manual mode', () => {
    expect(shouldAutoJump(TEST_TALES, '1000', 'manual', 4)).toBe(false);
  });
});

describe('searchTales', () => {
  it('prioritizes exact ID matches before prefix and text matches', () => {
    const results = searchTales(TEST_TALES, '1001');
    expect(results[0]?.id).toBe('1001');
  });

  it('finds entries by prefix ID before content matches', () => {
    const results = searchTales(TEST_TALES, '100');
    expect(results.slice(0, 3).map((e) => e.id)).toEqual(['1000', '1001', '1003']);
  });

  it('finds entries by prose or skill keyword', () => {
    const results = searchTales(TEST_TALES, 'willows');
    expect(results.some((e) => e.id === '1236')).toBe(true);
  });
});

describe('searchEntriesById', () => {
  it('matches only entry IDs and ignores prose cross-references', () => {
    const results = searchEntriesById(TEST_TALES, '1035');
    expect(results.map((e) => e.id)).toEqual(['1035']);
  });

  it('returns sorted prefix matches for partial numeric input', () => {
    const results = searchEntriesById(TEST_TALES, '100');
    expect(results.map((e) => e.id)).toEqual(['1000', '1001', '1003']);
  });
});

describe('findNearestEntries', () => {
  it('returns nearest numeric entries sorted by distance', () => {
    const nearest = findNearestEntries(TEST_TALES, '1002', 3);
    expect(nearest.map((e) => e.id)).toEqual(['1001', '1003', '1000']);
  });

  it('returns empty array for non-numeric targets', () => {
    expect(findNearestEntries(TEST_TALES, 'epilogue', 3)).toEqual([]);
  });

  it('supports alpha-prefixed numeric IDs for search, auto-jump, and nearest matches', () => {
    const soloDataset: TalesDataset = {
      meta: {
        gameId: 'arabian',
        title: 'Solo Test',
        source: 'extracted',
        entryCount: 4,
        generatedAt: '2026-01-01T00:00:00.000Z',
      },
      entries: {
        SQ100: { id: 'SQ100', page: 4, paragraphs: [], choices: [], outcomes: [] },
        SQ101: { id: 'SQ101', page: 4, paragraphs: [], choices: [], outcomes: [] },
        SQ109: { id: 'SQ109', page: 7, paragraphs: [], choices: [], outcomes: [] },
        SQ1000: { id: 'SQ1000', page: 96, paragraphs: [], choices: [], outcomes: [] },
      },
    };
    expect(searchEntriesById(soloDataset, 'SQ10').map((e) => e.id)).toEqual([
      'SQ100',
      'SQ101',
      'SQ109',
      'SQ1000',
    ]);
    expect(shouldAutoJump(soloDataset, 'SQ100', 'unique-prefix')).toBe(false);
    expect(shouldAutoJump(soloDataset, 'SQ101', 'unique-prefix')).toBe(true);
    expect(findNearestEntries(soloDataset, 'SQ105', 2).map((e) => e.id)).toEqual([
      'SQ101',
      'SQ109',
    ]);
  });
});

describe('loadCodexWithOrigin', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('falls back to sample when IndexedDB is unavailable and /tales.json fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network unavailable')));
    const loaded = await loadCodexWithOrigin({
      sampleDataset: TEST_TALES,
      expectedGameId: 'arthurian',
      allowMissingGameId: true,
    });
    expect(loaded.origin).toBe('sample');
    expect(loaded.dataset).toEqual(TEST_TALES);
  });

  it('loads local /tales.json when available and IndexedDB is empty', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => TEST_TALES,
      }),
    );
    const loaded = await loadCodexWithOrigin({
      sampleDataset: TEST_TALES,
      expectedGameId: 'arthurian',
      allowMissingGameId: true,
    });
    expect(loaded.origin).toBe('local-file');
    expect(loaded.dataset.meta.entryCount).toBe(
      Object.keys(TEST_TALES.entries).length,
    );
  });
});
