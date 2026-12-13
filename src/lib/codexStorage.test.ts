import { describe, expect, it } from 'vitest';
import { SAMPLE_TALES } from '../data/sampleTales';
import { loadImportedCodex, validateTalesDataset } from './codexStorage';

describe('validateTalesDataset', () => {
  it('accepts a valid dataset and normalizes meta fields', () => {
    const validated = validateTalesDataset({
      meta: { title: 'Custom Codex' },
      entries: SAMPLE_TALES.entries,
    });
    expect(validated.meta.source).toBe('extracted');
    expect(validated.meta.entryCount).toBe(Object.keys(SAMPLE_TALES.entries).length);
    expect(validated.meta.title).toBe('Custom Codex');
    expect(typeof validated.meta.generatedAt).toBe('string');
  });

  it('rejects non-object, missing entries, or empty entries', () => {
    expect(() => validateTalesDataset(null)).toThrow(/JSON object/i);
    expect(() => validateTalesDataset({})).toThrow(/entries/i);
    expect(() => validateTalesDataset({ entries: {} })).toThrow(/empty/i);
  });

  it('rejects malformed entries missing id, numeric page, or paragraphs array', () => {
    expect(() =>
      validateTalesDataset({
        entries: {
          '1000': { id: '1000', page: '1', paragraphs: [] },
        },
      }),
    ).toThrow(/Invalid entry "1000"/);
  });
});

describe('loadImportedCodex', () => {
  it('returns null gracefully when IndexedDB is unavailable', async () => {
    const result = await loadImportedCodex();
    expect(result).toBeNull();
  });
});
