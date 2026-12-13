import type { TaleEntry, TalesDataset } from '../types/tale';

const DB_NAME = 'futureking-codex';
const DB_VERSION = 1;
const STORE_NAME = 'codex';
const PRIMARY_KEY = 'primary';

function isValidEntry(value: unknown): value is TaleEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === 'string' &&
    entry.id.trim().length > 0 &&
    typeof entry.page === 'number' &&
    Number.isFinite(entry.page) &&
    Array.isArray(entry.paragraphs)
  );
}

export function validateTalesDataset(raw: unknown): TalesDataset {
  if (!raw || typeof raw !== 'object') {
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

  for (const key of keys) {
    if (!isValidEntry(rawEntries[key])) {
      throw new Error(
        `Invalid entry "${key}": expected id (string), page (number), and paragraphs (array).`,
      );
    }
  }

  const rawMeta =
    candidate.meta && typeof candidate.meta === 'object'
      ? (candidate.meta as Record<string, unknown>)
      : {};

  return {
    meta: {
      title:
        typeof rawMeta.title === 'string' && rawMeta.title.trim()
          ? rawMeta.title.trim()
          : 'Tales of the Arthurian Knights — Book of Tales',
      source: 'extracted',
      entryCount: keys.length,
      generatedAt:
        typeof rawMeta.generatedAt === 'string' && rawMeta.generatedAt.trim()
          ? rawMeta.generatedAt
          : new Date().toISOString(),
    },
    entries: rawEntries as Record<string, TaleEntry>,
  };
}

function openCodexDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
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

export async function saveImportedCodex(dataset: TalesDataset): Promise<void> {
  const validated = validateTalesDataset(dataset);
  const db = await openCodexDb();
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

export async function loadImportedCodex(): Promise<TalesDataset | null> {
  if (typeof indexedDB === 'undefined') {
    return null;
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openCodexDb();
    const raw = await new Promise<unknown>((resolve, reject) => {
      const tx = db!.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(PRIMARY_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (!raw) return null;
    return validateTalesDataset(raw);
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

export async function clearImportedCodex(): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    return;
  }

  const db = await openCodexDb();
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
