import { describe, expect, it } from 'vitest';
import { validateTalesDataset } from '@book-of-tales/core';
import {
  extractArabianExtras,
  matchEncounterToMatrixRow,
} from '../lib/arabianMatrices';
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

  it('includes valid sample encounterTables and reactionMatrices in extras', () => {
    const extras = extractArabianExtras(SAMPLE_TALES);
    expect(extras).not.toBeNull();
    expect(Object.keys(extras!.encounterTables)).toEqual(['1', '84']);
    expect(Object.keys(extras!.reactionMatrices)).toEqual(['A', 'B']);

    const ids = new Set(Object.keys(SAMPLE_TALES.entries));
    for (const table of Object.values(extras!.encounterTables)) {
      expect(table.rows).toHaveLength(12);
      for (const row of table.rows) {
        const matrix = extras!.reactionMatrices[row.matrix];
        expect(matrix).toBeDefined();
        expect(matchEncounterToMatrixRow(matrix, row.label)).not.toBeNull();
      }
    }

    for (const matrix of Object.values(extras!.reactionMatrices)) {
      for (const row of matrix.rows) {
        expect(row.cells).toHaveLength(matrix.actions.length);
        for (const cell of row.cells) {
          if (cell !== null) {
            expect(ids.has(String(cell))).toBe(true);
          }
        }
      }
    }
  });
});
