import type { TaleEntry, TalesDataset } from '@book-of-tales/core';
import type { EncounterTable, ReactionMatrix } from './arabianMatrices';

export interface MatrixCellOverride {
  row: string;
  action: string;
  paragraph: number;
}

export interface Anniversary40RuleSection {
  heading: string;
  body: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface Anniversary40Rules {
  title: string;
  intro?: string;
  goldenRule?: string;
  sections: Anniversary40RuleSection[];
}

export interface Anniversary40StatusCard {
  name: string;
  flavor: string;
  effect: string[];
  toLose: string[];
}

export interface Anniversary40Data {
  entries: Record<string, TaleEntry>;
  encounterTables: Record<string, EncounterTable>;
  reactionMatrices: Record<string, ReactionMatrix>;
  matrixOverrides: Record<string, MatrixCellOverride[]>;
  rules?: Anniversary40Rules;
  statusCards?: Anniversary40StatusCard[];
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidMatrixOverride(value: unknown): value is MatrixCellOverride {
  if (!isPlainRecord(value)) return false;
  return (
    typeof value.row === 'string' &&
    typeof value.action === 'string' &&
    typeof value.paragraph === 'number' &&
    Number.isFinite(value.paragraph)
  );
}

function isValidRuleSection(value: unknown): value is Anniversary40RuleSection {
  if (!isPlainRecord(value)) return false;
  if (typeof value.heading !== 'string' || !Array.isArray(value.body)) return false;
  if (!value.body.every((line) => typeof line === 'string')) return false;
  if (value.table !== undefined) {
    if (!isPlainRecord(value.table)) return false;
    const { headers, rows } = value.table;
    if (!Array.isArray(headers) || !headers.every((h) => typeof h === 'string')) {
      return false;
    }
    if (
      !Array.isArray(rows) ||
      !rows.every((r) => Array.isArray(r) && r.every((c) => typeof c === 'string'))
    ) {
      return false;
    }
  }
  return true;
}

function isValidStatusCard(value: unknown): value is Anniversary40StatusCard {
  if (!isPlainRecord(value)) return false;
  return (
    typeof value.name === 'string' &&
    typeof value.flavor === 'string' &&
    Array.isArray(value.effect) &&
    value.effect.every((line) => typeof line === 'string') &&
    Array.isArray(value.toLose) &&
    value.toLose.every((line) => typeof line === 'string')
  );
}

function isValidRules(value: unknown): value is Anniversary40Rules {
  if (!isPlainRecord(value)) return false;
  return (
    typeof value.title === 'string' &&
    (value.intro === undefined || typeof value.intro === 'string') &&
    (value.goldenRule === undefined || typeof value.goldenRule === 'string') &&
    Array.isArray(value.sections) &&
    value.sections.every(isValidRuleSection)
  );
}

export function extractAnniversary40(dataset: TalesDataset): Anniversary40Data | null {
  const rawExtras = dataset.extras;
  if (!isPlainRecord(rawExtras)) return null;
  const raw = rawExtras.anniversary40;
  if (!isPlainRecord(raw)) return null;

  const entries: Record<string, TaleEntry> = {};
  if (isPlainRecord(raw.entries)) {
    for (const [key, val] of Object.entries(raw.entries)) {
      if (isPlainRecord(val) && typeof val.id === 'string') {
        entries[key] = val as unknown as TaleEntry;
      }
    }
  }

  const encounterTables: Record<string, EncounterTable> = {};
  if (isPlainRecord(raw.encounterTables)) {
    for (const [key, val] of Object.entries(raw.encounterTables)) {
      if (isPlainRecord(val) && typeof val.id === 'string' && Array.isArray(val.rows)) {
        encounterTables[key] = val as unknown as EncounterTable;
      }
    }
  }

  const reactionMatrices: Record<string, ReactionMatrix> = {};
  if (isPlainRecord(raw.reactionMatrices)) {
    for (const [key, val] of Object.entries(raw.reactionMatrices)) {
      if (
        isPlainRecord(val) &&
        typeof val.id === 'string' &&
        Array.isArray(val.actions) &&
        Array.isArray(val.rows)
      ) {
        reactionMatrices[key] = val as unknown as ReactionMatrix;
      }
    }
  }

  const matrixOverrides: Record<string, MatrixCellOverride[]> = {};
  if (isPlainRecord(raw.matrixOverrides)) {
    for (const [matrixId, list] of Object.entries(raw.matrixOverrides)) {
      if (Array.isArray(list)) {
        const valid = list.filter(isValidMatrixOverride);
        if (valid.length > 0) {
          matrixOverrides[matrixId] = valid;
        }
      }
    }
  }

  if (
    Object.keys(entries).length === 0 &&
    Object.keys(encounterTables).length === 0 &&
    Object.keys(reactionMatrices).length === 0 &&
    Object.keys(matrixOverrides).length === 0
  ) {
    return null;
  }

  const rules = isValidRules(raw.rules) ? raw.rules : undefined;
  const statusCards = Array.isArray(raw.statusCards)
    ? raw.statusCards.filter(isValidStatusCard)
    : undefined;

  return {
    entries,
    encounterTables,
    reactionMatrices,
    matrixOverrides,
    ...(rules ? { rules } : {}),
    ...(statusCards && statusCards.length > 0 ? { statusCards } : {}),
  };
}

export function hasAnniversary40(dataset: TalesDataset): boolean {
  return extractAnniversary40(dataset) !== null;
}

export function hasAnniversary40RulesReference(dataset: TalesDataset): boolean {
  const anniv = extractAnniversary40(dataset);
  if (!anniv) return false;
  const hasRules = Boolean(anniv.rules && anniv.rules.sections.length > 0);
  const hasStatusCards = Boolean(anniv.statusCards && anniv.statusCards.length > 0);
  return hasRules || hasStatusCards;
}

/**
 * Returns rawDataset untouched when disabled (pure 2009 Z-Man edition).
 * When enabled, returns a non-mutated copy with 40th Anniversary entries, tables,
 * matrices (P & Q), and targeted cell overrides (e.g., B/I) overlaid.
 */
export function applyAnniversary40Overlay(
  rawDataset: TalesDataset,
  enabled: boolean,
): TalesDataset {
  if (!enabled) return rawDataset;
  const anniv = extractAnniversary40(rawDataset);
  if (!anniv) return rawDataset;

  const mergedEntries: Record<string, TaleEntry> = {
    ...rawDataset.entries,
    ...anniv.entries,
  };

  const rawExtras = isPlainRecord(rawDataset.extras) ? rawDataset.extras : {};
  const baseTables = isPlainRecord(rawExtras.encounterTables)
    ? (rawExtras.encounterTables as Record<string, EncounterTable>)
    : {};
  const baseMatrices = isPlainRecord(rawExtras.reactionMatrices)
    ? (rawExtras.reactionMatrices as Record<string, ReactionMatrix>)
    : {};

  const mergedMatrices: Record<string, ReactionMatrix> = {
    ...baseMatrices,
    ...anniv.reactionMatrices,
  };

  for (const [matrixId, overrides] of Object.entries(anniv.matrixOverrides)) {
    const target = mergedMatrices[matrixId];
    if (!target) continue;

    const clonedRows = target.rows.map((row) => ({
      ...row,
      cells: [...row.cells],
    }));

    for (const override of overrides) {
      const actionIdx = target.actions.findIndex(
        (act) => act.trim().toLowerCase() === override.action.trim().toLowerCase(),
      );
      if (actionIdx === -1) continue;
      const rowMatch = clonedRows.find(
        (row) => row.label.trim().toLowerCase() === override.row.trim().toLowerCase(),
      );
      if (!rowMatch) continue;
      rowMatch.cells[actionIdx] = override.paragraph;
    }

    mergedMatrices[matrixId] = {
      ...target,
      rows: clonedRows,
    };
  }

  return {
    ...rawDataset,
    meta: {
      ...rawDataset.meta,
      entryCount: Object.keys(mergedEntries).length,
    },
    entries: mergedEntries,
    extras: {
      ...rawExtras,
      encounterTables: {
        ...baseTables,
        ...anniv.encounterTables,
      },
      reactionMatrices: mergedMatrices,
    },
  };
}
