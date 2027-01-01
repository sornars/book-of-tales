import type { TaleEntry } from '@book-of-tales/core';

export interface ResolvedEncounterEntity {
  /** Short noun/entity string used to replace "the other" (e.g. "Merchant", "’Efreet"). */
  entity: string;
  /** Full descriptive label shown in the reader badge (e.g. "Lost Merchant", "Cunning Merchant"). */
  displayLabel: string;
}

const COMPOUND_TAILS = new Set(['slide', 'game', 'man', 'customs']);

const FIXED_MATRIX_ENTITIES: Record<string, string> = {
  P: 'Merchant',
  Q: 'Dervish',
};

function normalizeAlphaNum(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Strip the leading adjective/row prefix from an encounter table label to extract
 * the core encountered noun (e.g. "Lost Merchant" -> "Merchant").
 */
function extractEntityFromEncounterLabel(
  encounterOriginLabel: string,
  matrixRowLabel: string,
): string {
  const full = encounterOriginLabel.trim();
  const row = matrixRowLabel.trim();
  if (!full) return '';

  const fullNorm = normalizeAlphaNum(full);
  const rowNorm = normalizeAlphaNum(row);

  let tail = '';
  if (rowNorm && fullNorm.startsWith(`${rowNorm} `)) {
    const rowWordCount = rowNorm.split(' ').length;
    const rawWords = full.split(/\s+/);
    if (rawWords.length > rowWordCount) {
      tail = rawWords.slice(rowWordCount).join(' ').trim();
    }
  } else {
    // Handle stem/abbreviation mismatches in tables 1–83 (e.g. "Wealthy Merchant" -> "Wealth",
    // "P'Joker Enchantress" -> "Practical Joker").
    const rawWords = full.split(/\s+/);
    if (rawWords.length >= 2) {
      const candidateTail = rawWords[rawWords.length - 1].trim();
      const firstNorm = normalizeAlphaNum(rawWords[0]);
      if (
        rowNorm.length >= 4 &&
        (firstNorm.startsWith(rowNorm) ||
          rowNorm.startsWith(firstNorm) ||
          (rawWords[0].includes('’') || rawWords[0].includes("'")))
      ) {
        tail = candidateTail;
      }
    }
  }

  if (!tail) {
    return full;
  }

  if (COMPOUND_TAILS.has(normalizeAlphaNum(tail))) {
    return full;
  }

  return tail;
}

/**
 * Resolve the actual entity being encountered when jumping from Encounters & Matrices.
 * Returns null when only an adjective is known (e.g. adjective tables 84–121 or direct
 * Matrix A–M, O selections).
 */
export function resolveEncounterEntity({
  matrixId,
  matrixRowLabel,
  encounterOriginLabel,
  encounterTableKind,
}: {
  matrixId: string;
  matrixRowLabel: string;
  encounterOriginLabel?: string | null;
  encounterTableKind?: 'encounter' | 'adjective' | null;
}): ResolvedEncounterEntity | null {
  const mat = matrixId.trim().toUpperCase();
  const row = matrixRowLabel.trim();
  const origin = encounterOriginLabel?.trim() ?? '';

  if (!mat || !row) return null;

  // 1. Encounter Tables 1–83 have explicit adjective + entity labels
  if (encounterTableKind === 'encounter' && origin) {
    const entity = extractEntityFromEncounterLabel(origin, row);
    if (!entity) return null;
    return { entity, displayLabel: origin };
  }

  // 2. Fixed-entity Reaction Matrices (40th Anniversary Merchant/Dervish)
  const fixedEntity = FIXED_MATRIX_ENTITIES[mat];
  if (fixedEntity) {
    const displayLabel =
      origin && encounterTableKind === 'adjective'
        ? `${origin} ${fixedEntity}`
        : `${row} ${fixedEntity}`;
    return { entity: fixedEntity, displayLabel };
  }

  // 3. Matrix N rows name the terrain encounter directly (e.g. Barber, Lion, Dendan)
  if (mat === 'N') {
    return { entity: row, displayLabel: row };
  }

  return null;
}

const OTHER_POSSESSIVE_RE = /\b(the)\s+other(['’]s)\b/gi;
const OTHER_PLAIN_RE =
  /\b(the)\s+other\b(?!\s+(?:hand|side|end|way|day|half|player|players|ship|ships|boat|boats|island|islands|direction|directions|man|men|woman|women|one|ones|two|three|four|five|time|times|part|parts|world|city|cities|town|road|path|street|room|door|bank|shore|guards|merchants|passengers|sailors|guests|travelers|people|things|treasures|treasure|skills|skill|statuses|status|person|persons|ear|eye|arm|leg|foot|cheek|shoulder|pocket|sleeve|shoe|wall|corner|edge|table|chair|bed|window|gate|bridge|tower|mountain|hill|tree|river|sea|tent|house|palace|chamber|hall|box|bag|chest|jar|bottle|ring|gem|stone|coin|coins|card|cards|die|dice)\b)/gi;

/**
 * Safely replace "the other" / "The other" / "the other's" with the resolved entity,
 * preserving article capitalization and possessive grammar while guarding common idioms.
 */
export function replaceTheOtherInText(text: string, entity: string): string {
  const cleanEntity = entity.trim();
  if (!cleanEntity || !text) return text;

  const possessiveSuffix = (rawSuffix: string): string => {
    const apostrophe = rawSuffix[0];
    return cleanEntity.toLowerCase().endsWith('s')
      ? apostrophe
      : `${apostrophe}s`;
  };

  const afterPossessive = text.replace(
    OTHER_POSSESSIVE_RE,
    (_full, article: string, rawSuffix: string) =>
      `${article} ${cleanEntity}${possessiveSuffix(rawSuffix)}`,
  );

  return afterPossessive.replace(
    OTHER_PLAIN_RE,
    (_full, article: string) => `${article} ${cleanEntity}`,
  );
}

/**
 * Return a non-mutated copy of `entry` with "the other" replaced across readable prose fields
 * (leaving entry IDs, outcome badges/labels, rewards, and cross-references untouched).
 */
export function applyReplaceOtherToEntry(
  entry: TaleEntry,
  entity: string,
): { entry: TaleEntry; changed: boolean } {
  const cleanEntity = entity.trim();
  if (!cleanEntity) {
    return { entry, changed: false };
  }

  let changed = false;
  const sub = (value: string): string => {
    const next = replaceTheOtherInText(value, cleanEntity);
    if (next !== value) changed = true;
    return next;
  };

  const title = entry.title !== undefined ? sub(entry.title) : undefined;
  const condition = entry.condition !== undefined ? sub(entry.condition) : undefined;
  const skillPrompt =
    entry.skillPrompt !== undefined ? sub(entry.skillPrompt) : undefined;
  const paragraphs = entry.paragraphs.map(sub);
  const choices = entry.choices.map((c) => {
    const text = sub(c.text);
    return text === c.text ? c : { ...c, text };
  });
  const outcomes = entry.outcomes.map((o) => {
    const body = o.body.map(sub);
    const bodyChanged = body.some((line, i) => line !== o.body[i]);
    return bodyChanged ? { ...o, body } : o;
  });

  if (!changed) {
    return { entry, changed: false };
  }

  return {
    entry: {
      ...entry,
      ...(title !== undefined ? { title } : {}),
      ...(condition !== undefined ? { condition } : {}),
      ...(skillPrompt !== undefined ? { skillPrompt } : {}),
      paragraphs,
      choices,
      outcomes,
    },
    changed: true,
  };
}
