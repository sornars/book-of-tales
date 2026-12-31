import type { AutoJumpMode, TextSegment } from '../types/config';
import type { TaleEntry, TalesDataset } from '../types/tale';
import {
  loadImportedCodex,
  validateTalesDataset,
  type CodexStorageOptions,
} from './codexStorage';

export type { TextSegment } from '../types/config';

export type CodexOrigin = 'indexeddb' | 'local-file' | 'sample';

export interface LoadedCodex {
  dataset: TalesDataset;
  origin: CodexOrigin;
}

export interface LoadCodexOptions extends CodexStorageOptions {
  sampleDataset: TalesDataset;
}

export function defaultNormalizeEntryId(input: string): string {
  const raw = input.trim().replace(/^#/, '');
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  return decoded.trim();
}

export function normalizeEntryId(input: string): string {
  const cleaned = defaultNormalizeEntryId(input);
  if (cleaned.toLowerCase() === 'epilogue') {
    return 'epilogue';
  }
  return cleaned;
}

export function getTaleEntry(
  dataset: TalesDataset,
  id: string,
): TaleEntry | undefined {
  return Object.hasOwn(dataset.entries, id) ? dataset.entries[id] : undefined;
}

const REF_REGEX = /\((\d{4})\)|\b((?:turn(?:\s+immediately)?\s+to|go\s+to)\s+)(\d{4})\b/gi;

export function tokenizeWithRefs(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  REF_REGEX.lastIndex = 0;
  while ((match = REF_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        value: text.slice(lastIndex, match.index),
      });
    }
    if (match[1]) {
      segments.push({
        type: 'ref',
        value: match[0],
        id: match[1],
      });
    } else if (match[2] && match[3]) {
      segments.push({
        type: 'text',
        value: match[2],
      });
      segments.push({
        type: 'ref',
        value: match[3],
        id: match[3],
      });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({
      type: 'text',
      value: text.slice(lastIndex),
    });
  }

  if (segments.length === 0) {
    segments.push({ type: 'text', value: text });
  }

  return segments;
}

export function shouldAutoJump(
  dataset: TalesDataset,
  query: string,
  mode: AutoJumpMode,
  fixedLength = 4,
): boolean {
  if (!query || mode === 'manual') {
    return false;
  }

  if (!getTaleEntry(dataset, query)) {
    return false;
  }

  if (mode === 'fixed-length') {
    return query.length === fixedLength;
  }

  // 'unique-prefix': only auto-jump when no other entry ID starts with this prefix
  const lower = query.toLowerCase();
  for (const id of Object.keys(dataset.entries)) {
    const idLower = id.toLowerCase();
    if (idLower !== lower && idLower.startsWith(lower)) {
      return false;
    }
  }
  return true;
}

export function searchTales(
  dataset: TalesDataset,
  query: string,
  limit = 12,
  normalizeFn: (input: string) => string = normalizeEntryId,
): TaleEntry[] {
  const normalized = normalizeFn(query);
  if (!normalized) {
    return [];
  }

  const lower = normalized.toLowerCase();
  const entries = Object.values(dataset.entries);

  const exactMatches: TaleEntry[] = [];
  const prefixMatches: TaleEntry[] = [];
  const contentMatches: TaleEntry[] = [];

  for (const entry of entries) {
    const entryIdLower = entry.id.toLowerCase();
    if (entryIdLower === lower) {
      exactMatches.push(entry);
      continue;
    }

    if (entryIdLower.startsWith(lower)) {
      prefixMatches.push(entry);
      continue;
    }

    const haystack = [
      entry.title ?? '',
      entry.condition ?? '',
      entry.skillPrompt ?? '',
      ...entry.paragraphs,
      ...entry.choices.map((c) => c.text),
      ...entry.outcomes.flatMap((o) => [o.label, ...o.body, ...o.rewards]),
    ]
      .join(' ')
      .toLowerCase();

    if (haystack.includes(lower)) {
      contentMatches.push(entry);
    }
  }

  prefixMatches.sort((a, b) => a.id.localeCompare(b.id));
  contentMatches.sort((a, b) => a.id.localeCompare(b.id));

  return [...exactMatches, ...prefixMatches, ...contentMatches].slice(0, limit);
}

const PREFIXED_ID_REGEX = /^([A-Za-z]+)(\d+)$/;

function compareEntryIds(a: string, b: string): number {
  const matchA = PREFIXED_ID_REGEX.exec(a);
  const matchB = PREFIXED_ID_REGEX.exec(b);
  if (
    matchA &&
    matchB &&
    matchA[1].toLowerCase() === matchB[1].toLowerCase()
  ) {
    const diff = Number(matchA[2]) - Number(matchB[2]);
    if (diff !== 0) return diff;
  }
  return a.localeCompare(b);
}

/**
 * Search strictly by entry ID (exact match first, then ID prefix matches)
 * so numeric lookups never match unrelated prose references.
 */
export function searchEntriesById(
  dataset: TalesDataset,
  query: string,
  limit = 8,
  normalizeFn: (input: string) => string = normalizeEntryId,
): TaleEntry[] {
  const normalized = normalizeFn(query);
  if (!normalized) {
    return [];
  }

  const lower = normalized.toLowerCase();
  const exactMatches: TaleEntry[] = [];
  const prefixMatches: TaleEntry[] = [];

  for (const entry of Object.values(dataset.entries)) {
    const entryIdLower = entry.id.toLowerCase();
    if (entryIdLower === lower) {
      exactMatches.push(entry);
    } else if (entryIdLower.startsWith(lower)) {
      prefixMatches.push(entry);
    }
  }

  prefixMatches.sort((a, b) => compareEntryIds(a.id, b.id));
  return [...exactMatches, ...prefixMatches].slice(0, limit);
}

/**
 * Find the numerically closest valid entries when a numbered (or alpha-prefixed numeric) entry is missing.
 */
export function findNearestEntries(
  dataset: TalesDataset,
  targetId: string,
  count = 3,
  normalizeFn: (input: string) => string = normalizeEntryId,
): TaleEntry[] {
  const cleaned = normalizeFn(targetId);
  const prefixedTarget = PREFIXED_ID_REGEX.exec(cleaned);
  if (prefixedTarget) {
    const targetPrefix = prefixedTarget[1].toLowerCase();
    const targetNum = Number(prefixedTarget[2]);
    return Object.values(dataset.entries)
      .filter((entry) => {
        const m = PREFIXED_ID_REGEX.exec(entry.id);
        return m !== null && m[1].toLowerCase() === targetPrefix;
      })
      .sort((a, b) => {
        const numA = Number(PREFIXED_ID_REGEX.exec(a.id)![2]);
        const numB = Number(PREFIXED_ID_REGEX.exec(b.id)![2]);
        const diffA = Math.abs(numA - targetNum);
        const diffB = Math.abs(numB - targetNum);
        if (diffA !== diffB) return diffA - diffB;
        return compareEntryIds(a.id, b.id);
      })
      .slice(0, count);
  }

  if (!/^\d+$/.test(cleaned)) {
    return [];
  }

  const targetNum = Number(cleaned);
  return Object.values(dataset.entries)
    .filter((entry) => /^\d+$/.test(entry.id))
    .sort((a, b) => {
      const diffA = Math.abs(Number(a.id) - targetNum);
      const diffB = Math.abs(Number(b.id) - targetNum);
      if (diffA !== diffB) return diffA - diffB;
      return a.id.localeCompare(b.id);
    })
    .slice(0, count);
}

export async function loadCodexWithOrigin(
  options: LoadCodexOptions,
): Promise<LoadedCodex> {
  const imported = await loadImportedCodex(options);
  if (imported) {
    return { dataset: imported, origin: 'indexeddb' };
  }

  try {
    const res = await fetch('./tales.json', { cache: 'no-cache' });
    if (res.ok) {
      const data = validateTalesDataset(await res.json(), options);
      return { dataset: data, origin: 'local-file' };
    }
  } catch {
    // Fall back to sample codex when /tales.json is not present or offline
  }

  return { dataset: options.sampleDataset, origin: 'sample' };
}
