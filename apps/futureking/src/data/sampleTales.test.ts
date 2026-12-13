import { describe, expect, it } from 'vitest';
import { SAMPLE_TALES } from './sampleTales';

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
