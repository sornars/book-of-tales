import { SAMPLE_TALES } from '../data/sampleTales';
import type { TaleEntry, TalesDataset } from '../types/tale';
import { loadImportedCodex, validateTalesDataset } from './codexStorage';

export interface TextSegment {
  type: 'text' | 'ref';
  value: string;
  id?: string;
}

export type CodexOrigin = 'indexeddb' | 'local-file' | 'sample';

export interface LoadedCodex {
  dataset: TalesDataset;
  origin: CodexOrigin;
}

export function normalizeEntryId(input: string): string {
  const raw = input.trim().replace(/^#/, '');
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  const cleaned = decoded.trim();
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

export function searchTales(
  dataset: TalesDataset,
  query: string,
  limit = 12,
): TaleEntry[] {
  const normalized = normalizeEntryId(query);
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

export async function loadCodexWithOrigin(): Promise<LoadedCodex> {
  const imported = await loadImportedCodex();
  if (imported) {
    return { dataset: imported, origin: 'indexeddb' };
  }

  try {
    const res = await fetch('./tales.json', { cache: 'no-cache' });
    if (res.ok) {
      const data = validateTalesDataset(await res.json());
      return { dataset: data, origin: 'local-file' };
    }
  } catch {
    // Fall back to sample codex when /tales.json is not present or offline
  }

  return { dataset: SAMPLE_TALES, origin: 'sample' };
}

export async function loadTalesDataset(): Promise<TalesDataset> {
  const { dataset } = await loadCodexWithOrigin();
  return dataset;
}
