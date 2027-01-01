import type { LookupToolAction, TalesDataset } from '@book-of-tales/core';
import { extractArabianExtras } from './arabianMatrices';

export interface EncounterMatrixToolPayload {
  tab: 'tables' | 'matrices';
  tableId?: string;
  matrixId?: string;
}

const TABLE_QUERY_RE = /^(?:table\s*)?(\d{1,3})$/i;
const MATRIX_QUERY_RE = /^(?:matrix\s*)?([a-z])$/i;

/**
 * Resolve Encounter Table numbers (1–121) or Reaction Matrix letters (A–Q)
 * typed into the main lookup bar to open EncounterMatrixModal pre-loaded.
 */
export function resolveArabianLookupAction(
  rawQuery: string,
  dataset: TalesDataset,
): LookupToolAction | null {
  const extras = extractArabianExtras(dataset);
  if (!extras) return null;

  const cleaned = rawQuery.trim().replace(/^#/, '').trim();
  if (!cleaned) return null;

  const tableMatch = TABLE_QUERY_RE.exec(cleaned);
  if (tableMatch) {
    const tableId = String(Number(tableMatch[1]));
    if (Object.hasOwn(extras.encounterTables, tableId)) {
      const table = extras.encounterTables[tableId];
      let label: string;
      if (table.kind === 'adjective' && table.matrix) {
        label = `Encounter Table · Matrix ${table.matrix}`;
      } else {
        const distinctMatrices = Array.from(
          new Set(
            table.rows
              .map((row) => row.matrix?.toUpperCase())
              .filter((m): m is string => Boolean(m)),
          ),
        ).sort();
        if (distinctMatrices.length > 0) {
          const shown = distinctMatrices.slice(0, 4).join(', ');
          label =
            distinctMatrices.length === 1
              ? `Encounter Chart · Matrix ${shown}`
              : `Encounter Chart · Matrices ${shown}`;
        } else {
          label = `Encounter Chart · ${table.rows.length} results`;
        }
      }
      return {
        toolId: 'encounter-matrix',
        payload: { tab: 'tables', tableId } satisfies EncounterMatrixToolPayload,
        badge: `Table ${tableId}`,
        label,
      };
    }
    return null;
  }

  const matrixMatch = MATRIX_QUERY_RE.exec(cleaned);
  if (matrixMatch) {
    const matrixId = matrixMatch[1].toUpperCase();
    if (Object.hasOwn(extras.reactionMatrices, matrixId)) {
      const matrix = extras.reactionMatrices[matrixId];
      return {
        toolId: 'encounter-matrix',
        payload: { tab: 'matrices', matrixId } satisfies EncounterMatrixToolPayload,
        badge: `Matrix ${matrixId}`,
        label: `Reaction Matrix · ${matrix.rows.length} rows`,
      };
    }
  }

  return null;
}
