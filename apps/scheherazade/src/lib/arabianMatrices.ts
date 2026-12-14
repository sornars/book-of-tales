import type { TalesDataset } from '@book-of-tales/core';
import type { DestinyDieFace } from '../assist/arabianDice';

export interface EncounterTableRow {
  roll: number;
  label: string;
  matrix: string;
}

export interface EncounterTable {
  id: string;
  kind: 'encounter' | 'adjective';
  matrix?: string;
  rows: EncounterTableRow[];
}

export interface ReactionMatrixRow {
  label: string;
  cells: Array<number | null>;
}

export interface ReactionMatrix {
  id: string;
  actions: string[];
  rows: ReactionMatrixRow[];
}

export interface ArabianMatrixExtras {
  encounterTables: Record<string, EncounterTable>;
  reactionMatrices: Record<string, ReactionMatrix>;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidEncounterRow(value: unknown): value is EncounterTableRow {
  if (!isPlainRecord(value)) return false;
  return (
    typeof value.roll === 'number' &&
    Number.isFinite(value.roll) &&
    typeof value.label === 'string' &&
    typeof value.matrix === 'string'
  );
}

function isValidEncounterTable(value: unknown): value is EncounterTable {
  if (!isPlainRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    (value.kind === 'encounter' || value.kind === 'adjective') &&
    (value.matrix === undefined || typeof value.matrix === 'string') &&
    Array.isArray(value.rows) &&
    value.rows.every(isValidEncounterRow)
  );
}

function isValidMatrixRow(value: unknown): value is ReactionMatrixRow {
  if (!isPlainRecord(value)) return false;
  return (
    typeof value.label === 'string' &&
    Array.isArray(value.cells) &&
    value.cells.every(
      (cell) => cell === null || (typeof cell === 'number' && Number.isFinite(cell)),
    )
  );
}

function isValidReactionMatrix(value: unknown): value is ReactionMatrix {
  if (!isPlainRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    Array.isArray(value.actions) &&
    value.actions.every((action) => typeof action === 'string') &&
    Array.isArray(value.rows) &&
    value.rows.every(isValidMatrixRow)
  );
}

export function extractArabianExtras(
  dataset: TalesDataset,
): ArabianMatrixExtras | null {
  const rawExtras = dataset.extras;
  if (!isPlainRecord(rawExtras)) {
    return null;
  }

  const encounterTables: Record<string, EncounterTable> = {};
  if (isPlainRecord(rawExtras.encounterTables)) {
    for (const [key, value] of Object.entries(rawExtras.encounterTables)) {
      if (isValidEncounterTable(value)) {
        encounterTables[key] = value;
      }
    }
  }

  const reactionMatrices: Record<string, ReactionMatrix> = {};
  if (isPlainRecord(rawExtras.reactionMatrices)) {
    for (const [key, value] of Object.entries(rawExtras.reactionMatrices)) {
      if (isValidReactionMatrix(value)) {
        reactionMatrices[key] = value;
      }
    }
  }

  if (
    Object.keys(encounterTables).length === 0 &&
    Object.keys(reactionMatrices).length === 0
  ) {
    return null;
  }

  return { encounterTables, reactionMatrices };
}

export function getSortedEncounterTables(
  tables: Record<string, EncounterTable>,
): EncounterTable[] {
  return Object.values(tables).sort((a, b) => {
    const na = Number(a.id);
    const nb = Number(b.id);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) {
      return na - nb;
    }
    return a.id.localeCompare(b.id);
  });
}

export function getSortedReactionMatrices(
  matrices: Record<string, ReactionMatrix>,
): ReactionMatrix[] {
  return Object.values(matrices).sort((a, b) => a.id.localeCompare(b.id));
}

function normalizeMatrixText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function matchEncounterToMatrixRow(
  matrix: ReactionMatrix,
  encounterLabel: string,
): number | null {
  const labelNorm = normalizeMatrixText(encounterLabel);
  if (!labelNorm || matrix.rows.length === 0) {
    return null;
  }

  // 1. Exact normalized match
  for (let i = 0; i < matrix.rows.length; i += 1) {
    if (normalizeMatrixText(matrix.rows[i].label) === labelNorm) {
      return i;
    }
  }

  // 2. Longest word-boundary prefix match (e.g. "Lonely Prince" -> "Lonely")
  let bestPrefixIdx: number | null = null;
  let bestPrefixLen = -1;
  for (let i = 0; i < matrix.rows.length; i += 1) {
    const rowNorm = normalizeMatrixText(matrix.rows[i].label);
    if (rowNorm && labelNorm.startsWith(`${rowNorm} `) && rowNorm.length > bestPrefixLen) {
      bestPrefixLen = rowNorm.length;
      bestPrefixIdx = i;
    }
  }
  if (bestPrefixIdx !== null) {
    return bestPrefixIdx;
  }

  // 3. First-word stem prefix match (e.g. "Wealthy Merchant" -> "Wealth", "Rhinoceros" -> "Rhino")
  const words = labelNorm.split(' ');
  const firstWord = words[0] ?? '';
  if (firstWord.length >= 4) {
    for (let i = 0; i < matrix.rows.length; i += 1) {
      const rowNorm = normalizeMatrixText(matrix.rows[i].label);
      if (
        rowNorm.length >= 4 &&
        (firstWord.startsWith(rowNorm) || rowNorm.startsWith(firstWord))
      ) {
        return i;
      }
    }
  }

  // 4. Initial abbreviation + second-word token match (e.g. "P'Joker Enchantress" -> "Practical Joker")
  if (words.length >= 2 && words[0].length > 0 && words[1].length > 0) {
    const secondWord = words[1];
    for (let i = 0; i < matrix.rows.length; i += 1) {
      const rowNorm = normalizeMatrixText(matrix.rows[i].label);
      const rowWords = rowNorm.split(' ');
      if (rowWords.includes(secondWord) && rowNorm.startsWith(words[0])) {
        return i;
      }
    }
  }

  return null;
}

export function filterMatrixRows(
  rows: ReactionMatrixRow[],
  query: string,
): Array<{ row: ReactionMatrixRow; index: number }> {
  const q = normalizeMatrixText(query);
  const results: Array<{ row: ReactionMatrixRow; index: number }> = [];
  for (let i = 0; i < rows.length; i += 1) {
    if (!q || normalizeMatrixText(rows[i].label).includes(q)) {
      results.push({ row: rows[i], index: i });
    }
  }
  return results;
}

export function rollEncounterTableValue(
  dieSides: 6 | 12,
  modifier: number,
  fixedDieRoll?: number,
): { dieRoll: number; modifier: number; clampedRoll: number } {
  const rawRoll =
    fixedDieRoll !== undefined
      ? fixedDieRoll
      : Math.floor(Math.random() * dieSides) + 1;
  const dieRoll = Math.min(dieSides, Math.max(1, Math.round(rawRoll)));
  const total = dieRoll + modifier;
  const clampedRoll = Math.min(12, Math.max(1, total));
  return { dieRoll, modifier, clampedRoll };
}

export function resolveMatrixParagraph(
  baseParagraph: number,
  face: DestinyDieFace,
): number {
  const delta = face === '-' ? -1 : face === '+' ? 1 : 0;
  return baseParagraph + delta;
}
