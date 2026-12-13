import type { TaleChoice, TaleEntry, TaleOutcome, TalesDataset } from '../types/tale';

const DEFAULT_DB_NAME = 'futureking-codex';
const DEFAULT_TITLE = 'Book of Tales Codex';
const DB_VERSION = 1;
const STORE_NAME = 'codex';
const PRIMARY_KEY = 'primary';

export const MAX_CODEX_FILE_BYTES = 25 * 1024 * 1024;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export interface CodexStorageOptions {
  dbName?: string;
  defaultTitle?: string;
  expectedGameId?: string;
  allowMissingGameId?: boolean;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isValidChoice(value: unknown): value is TaleChoice {
  if (!value || typeof value !== 'object') return false;
  const choice = value as Record<string, unknown>;
  return (
    typeof choice.text === 'string' &&
    typeof choice.targetId === 'string' &&
    (choice.requiresCondition === undefined || typeof choice.requiresCondition === 'boolean')
  );
}

function isValidOutcome(value: unknown): value is TaleOutcome {
  if (!value || typeof value !== 'object') return false;
  const outcome = value as Record<string, unknown>;
  return (
    typeof outcome.id === 'string' &&
    typeof outcome.label === 'string' &&
    isStringArray(outcome.body) &&
    isStringArray(outcome.rewards) &&
    isStringArray(outcome.crossReferences) &&
    (outcome.skill === undefined || typeof outcome.skill === 'string') &&
    (outcome.difficulty === undefined || outcome.difficulty === null || typeof outcome.difficulty === 'string') &&
    (outcome.badge === undefined || typeof outcome.badge === 'string') &&
    (outcome.isFailure === undefined || typeof outcome.isFailure === 'boolean')
  );
}

function isValidEntry(value: unknown): value is TaleEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === 'string' &&
    entry.id.trim().length > 0 &&
    typeof entry.page === 'number' &&
    Number.isFinite(entry.page) &&
    isStringArray(entry.paragraphs) &&
    Array.isArray(entry.choices) &&
    entry.choices.every(isValidChoice) &&
    Array.isArray(entry.outcomes) &&
    entry.outcomes.every(isValidOutcome) &&
    (entry.rewards === undefined || isStringArray(entry.rewards))
  );
}

function sanitizeExtras(rawExtras: unknown): Record<string, unknown> | undefined {
  if (rawExtras === undefined) return undefined;
  if (!rawExtras || typeof rawExtras !== 'object' || Array.isArray(rawExtras)) {
    throw new Error('Invalid codex file: "extras" must be an object.');
  }
  const source = rawExtras as Record<string, unknown>;
  const safeExtras: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(source)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Invalid extras key "${key}".`);
    }
    safeExtras[key] = source[key];
  }
  return safeExtras;
}

export function validateTalesDataset(
  raw: unknown,
  options: CodexStorageOptions = {},
): TalesDataset {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid codex file: expected a JSON object.');
  }

  const candidate = raw as Record<string, unknown>;
  if (!candidate.entries || typeof candidate.entries !== 'object' || Array.isArray(candidate.entries)) {
    throw new Error('Invalid codex file: missing "entries" object.');
  }

  const rawEntries = candidate.entries as Record<string, unknown>;
  const keys = Object.keys(rawEntries);
  if (keys.length === 0) {
    throw new Error('Invalid codex file: "entries" cannot be empty.');
  }

  const safeEntries: Record<string, TaleEntry> = Object.create(null);
  for (const key of keys) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Invalid entry key "${key}".`);
    }
    const val = rawEntries[key];
    if (!isValidEntry(val)) {
      throw new Error(
        `Invalid entry "${key}": expected id, numeric page, and valid paragraphs/choices/outcomes arrays.`,
      );
    }
    safeEntries[key] = val;
  }

  const rawMeta =
    candidate.meta && typeof candidate.meta === 'object'
      ? (candidate.meta as Record<string, unknown>)
      : {};

  const rawGameId =
    typeof rawMeta.gameId === 'string' && rawMeta.gameId.trim()
      ? rawMeta.gameId.trim()
      : undefined;

  if (options.expectedGameId) {
    if (rawGameId && rawGameId !== options.expectedGameId) {
      throw new Error(
        `Codex file belongs to "${rawGameId}", expected "${options.expectedGameId}".`,
      );
    }
    if (!rawGameId && !options.allowMissingGameId) {
      throw new Error(
        `Invalid codex file: missing meta.gameId (expected "${options.expectedGameId}").`,
      );
    }
  }

  const resolvedGameId = rawGameId ?? options.expectedGameId;
  const extras = sanitizeExtras(candidate.extras);

  const result: TalesDataset = {
    meta: {
      ...(resolvedGameId ? { gameId: resolvedGameId } : {}),
      title:
        typeof rawMeta.title === 'string' && rawMeta.title.trim()
          ? rawMeta.title.trim()
          : (options.defaultTitle ?? DEFAULT_TITLE),
      source: 'extracted',
      entryCount: keys.length,
      generatedAt:
        typeof rawMeta.generatedAt === 'string' && rawMeta.generatedAt.trim()
          ? rawMeta.generatedAt
          : new Date().toISOString(),
    },
    entries: safeEntries,
  };

  if (extras !== undefined) {
    result.extras = extras;
  }

  return result;
}

function openCodexDb(dbName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }

    const request = indexedDB.open(dbName, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB codex store.'));
  });
}

export async function saveImportedCodex(
  dataset: TalesDataset,
  options: CodexStorageOptions = {},
): Promise<void> {
  const validated = validateTalesDataset(dataset, options);
  const db = await openCodexDb(options.dbName ?? DEFAULT_DB_NAME);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(validated, PRIMARY_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error('Failed to save codex to IndexedDB.'));
    });
  } finally {
    db.close();
  }
}

export async function loadImportedCodex(
  options: CodexStorageOptions = {},
): Promise<TalesDataset | null> {
  if (typeof indexedDB === 'undefined') {
    return null;
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openCodexDb(options.dbName ?? DEFAULT_DB_NAME);
    const raw = await new Promise<unknown>((resolve, reject) => {
      const tx = db!.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(PRIMARY_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (!raw) return null;
    return validateTalesDataset(raw, options);
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

export async function clearImportedCodex(
  options: CodexStorageOptions = {},
): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    return;
  }

  const db = await openCodexDb(options.dbName ?? DEFAULT_DB_NAME);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(PRIMARY_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error('Failed to clear codex from IndexedDB.'));
    });
  } finally {
    db.close();
  }
}
