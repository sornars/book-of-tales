import { describe, expect, it } from 'vitest';
import type { TalesDataset } from '../types/tale';
import { loadImportedCodex, validateTalesDataset } from './codexStorage';

const FIXTURE_DATASET: TalesDataset = {
  meta: {
    gameId: 'arthurian',
    title: 'Sample Test Codex',
    source: 'sample',
    entryCount: 1,
    generatedAt: '2026-01-01T00:00:00.000Z',
  },
  entries: {
    '1000': {
      id: '1000',
      title: 'Entry 1000',
      page: 1,
      paragraphs: ['Opening paragraph.'],
      choices: [{ text: 'Proceed.', targetId: '1000' }],
      outcomes: [
        {
          id: 'out-1',
          label: 'Outcome 1',
          badge: 'Master',
          body: ['Resolved.'],
          rewards: [],
          crossReferences: [],
        },
      ],
    },
  },
};

describe('validateTalesDataset', () => {
  it('accepts a valid dataset and normalizes meta fields', () => {
    const validated = validateTalesDataset({
      meta: { title: 'Custom Codex' },
      entries: FIXTURE_DATASET.entries,
    });
    expect(validated.meta.source).toBe('extracted');
    expect(validated.meta.entryCount).toBe(1);
    expect(validated.meta.title).toBe('Custom Codex');
    expect(typeof validated.meta.generatedAt).toBe('string');
  });

  it('validates meta.gameId and supports allowMissingGameId for legacy Arthurian files', () => {
    const legacy = {
      meta: { title: 'Legacy Arthurian' },
      entries: FIXTURE_DATASET.entries,
    };

    const allowed = validateTalesDataset(legacy, {
      expectedGameId: 'arthurian',
      allowMissingGameId: true,
    });
    expect(allowed.meta.gameId).toBe('arthurian');

    expect(() =>
      validateTalesDataset(legacy, {
        expectedGameId: 'arabian',
        allowMissingGameId: false,
      }),
    ).toThrow(/missing meta\.gameId/i);

    expect(() =>
      validateTalesDataset(FIXTURE_DATASET, {
        expectedGameId: 'arabian',
        allowMissingGameId: true,
      }),
    ).toThrow(/belongs to "arthurian"/i);
  });

  it('preserves valid extras objects and rejects invalid or prototype-polluting extras', () => {
    const withExtras = validateTalesDataset({
      meta: { gameId: 'arabian', title: 'Arabian Codex' },
      entries: FIXTURE_DATASET.entries,
      extras: { reactionMatrices: { A: { Pray: 42 } } },
    });
    expect(withExtras.extras).toEqual({ reactionMatrices: { A: { Pray: 42 } } });

    expect(() =>
      validateTalesDataset({
        entries: FIXTURE_DATASET.entries,
        extras: ['not-an-object'],
      }),
    ).toThrow(/extras/i);

    const badExtras = JSON.parse('{"__proto__": {"polluted": true}}');
    expect(() =>
      validateTalesDataset({
        entries: FIXTURE_DATASET.entries,
        extras: badExtras,
      }),
    ).toThrow(/Invalid extras key/i);
  });

  it('rejects non-object, missing entries, or empty entries', () => {
    expect(() => validateTalesDataset(null)).toThrow(/JSON object/i);
    expect(() => validateTalesDataset({})).toThrow(/entries/i);
    expect(() => validateTalesDataset({ entries: {} })).toThrow(/empty/i);
  });

  it('rejects malformed entries missing choices/outcomes or non-string paragraphs', () => {
    expect(() =>
      validateTalesDataset({
        entries: {
          '1000': { id: '1000', page: '1', paragraphs: [] },
        },
      }),
    ).toThrow(/Invalid entry "1000"/);

    expect(() =>
      validateTalesDataset({
        entries: {
          '1000': { id: '1000', page: 1, paragraphs: ['ok'] },
        },
      }),
    ).toThrow(/Invalid entry "1000"/);

    expect(() =>
      validateTalesDataset({
        entries: {
          '1000': {
            id: '1000',
            page: 1,
            paragraphs: [123],
            choices: [],
            outcomes: [],
          },
        },
      }),
    ).toThrow(/Invalid entry "1000"/);
  });

  it('rejects forbidden prototype keys', () => {
    const maliciousEntries = JSON.parse(
      '{"__proto__": {"id": "x", "page": 1, "paragraphs": [], "choices": [], "outcomes": []}}',
    );
    expect(() => validateTalesDataset({ entries: maliciousEntries })).toThrow(
      /Invalid entry key/,
    );
    expect(() =>
      validateTalesDataset({
        entries: {
          constructor: {
            id: 'constructor',
            page: 1,
            paragraphs: [],
            choices: [],
            outcomes: [],
          },
        },
      }),
    ).toThrow(/Invalid entry key/);
  });
});

describe('loadImportedCodex', () => {
  it('returns null gracefully when IndexedDB is unavailable', async () => {
    const result = await loadImportedCodex();
    expect(result).toBeNull();
  });
});
