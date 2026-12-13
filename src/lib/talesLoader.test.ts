import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAMPLE_TALES } from '../data/sampleTales';
import {
  findNearestEntries,
  getTaleEntry,
  loadCodexWithOrigin,
  normalizeEntryId,
  searchEntriesById,
  searchTales,
  tokenizeWithRefs,
} from './talesLoader';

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
    expect(getTaleEntry(SAMPLE_TALES, '1000')?.id).toBe('1000');
    expect(getTaleEntry(SAMPLE_TALES, 'toString')).toBeUndefined();
    expect(getTaleEntry(SAMPLE_TALES, 'constructor')).toBeUndefined();
    expect(getTaleEntry(SAMPLE_TALES, '__proto__')).toBeUndefined();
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

describe('searchTales', () => {
  it('prioritizes exact ID matches before prefix and text matches', () => {
    const results = searchTales(SAMPLE_TALES, '1001');
    expect(results[0]?.id).toBe('1001');
  });

  it('finds entries by prefix ID before content matches', () => {
    const results = searchTales(SAMPLE_TALES, '100');
    expect(results.slice(0, 3).map((e) => e.id)).toEqual(['1000', '1001', '1003']);
  });

  it('finds entries by prose or skill keyword', () => {
    const results = searchTales(SAMPLE_TALES, 'willows');
    expect(results.some((e) => e.id === '1236')).toBe(true);
  });
});

describe('searchEntriesById', () => {
  it('matches only entry IDs and ignores prose cross-references', () => {
    const results = searchEntriesById(SAMPLE_TALES, '1035');
    expect(results.map((e) => e.id)).toEqual(['1035']);
  });

  it('returns sorted prefix matches for partial numeric input', () => {
    const results = searchEntriesById(SAMPLE_TALES, '100');
    expect(results.map((e) => e.id)).toEqual(['1000', '1001', '1003']);
  });
});

describe('findNearestEntries', () => {
  it('returns nearest numeric entries sorted by distance', () => {
    const nearest = findNearestEntries(SAMPLE_TALES, '1002', 3);
    expect(nearest.map((e) => e.id)).toEqual(['1001', '1003', '1000']);
  });

  it('returns empty array for non-numeric targets', () => {
    expect(findNearestEntries(SAMPLE_TALES, 'epilogue', 3)).toEqual([]);
  });
});

describe('SAMPLE_TALES', () => {
  it('contains valid entries and matching cross-reference targets', () => {
    const ids = new Set(Object.keys(SAMPLE_TALES.entries));
    expect(ids.has('1000')).toBe(true);
    expect(ids.has('epilogue')).toBe(true);
    for (const entry of Object.values(SAMPLE_TALES.entries)) {
      for (const choice of entry.choices) {
        expect(ids.has(choice.targetId)).toBe(true);
      }
      for (const outcome of entry.outcomes) {
        for (const ref of outcome.crossReferences) {
          expect(ids.has(ref)).toBe(true);
        }
      }
    }
  });
});

describe('loadCodexWithOrigin', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('falls back to sample when IndexedDB is unavailable and /tales.json fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network unavailable')));
    const loaded = await loadCodexWithOrigin();
    expect(loaded.origin).toBe('sample');
    expect(loaded.dataset).toEqual(SAMPLE_TALES);
  });

  it('loads local /tales.json when available and IndexedDB is empty', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => SAMPLE_TALES,
      }),
    );
    const loaded = await loadCodexWithOrigin();
    expect(loaded.origin).toBe('local-file');
    expect(loaded.dataset.meta.entryCount).toBe(
      Object.keys(SAMPLE_TALES.entries).length,
    );
  });
});
