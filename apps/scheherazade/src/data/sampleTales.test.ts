import { describe, expect, it } from 'vitest';
import { validateTalesDataset } from '@book-of-tales/core';
import { SAMPLE_TALES } from './sampleTales';

describe('SAMPLE_TALES (Scheherazade)', () => {
  it('validates against the arabian gameId schema and resolves all links', () => {
    const validated = validateTalesDataset(SAMPLE_TALES, {
      expectedGameId: 'arabian',
      allowMissingGameId: false,
    });
    expect(validated.meta.gameId).toBe('arabian');

    const ids = new Set(Object.keys(SAMPLE_TALES.entries));
    expect(ids.has('1')).toBe(true);
    expect(ids.has('1204')).toBe(true);
    expect(ids.has('1205')).toBe(true);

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
