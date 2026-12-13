import type { BookmarkItem } from '../types/tale';

/**
 * Normalize persisted bookmark entries, migrating legacy string[] values
 * cleanly while preserving optional trimmed notes and deduplicating by id.
 */
export function normalizeBookmarks(raw: unknown): BookmarkItem[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const result: BookmarkItem[] = [];

  for (const item of raw) {
    let id = '';
    let note: string | undefined;

    if (typeof item === 'string') {
      id = item.trim();
    } else if (item && typeof item === 'object') {
      const candidate = item as { id?: unknown; note?: unknown };
      if (typeof candidate.id === 'string') {
        id = candidate.id.trim();
      }
      if (typeof candidate.note === 'string') {
        const trimmedNote = candidate.note.trim();
        if (trimmedNote) {
          note = trimmedNote;
        }
      }
    }

    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push(note ? { id, note } : { id });
  }

  return result;
}

export function hasBookmark(items: BookmarkItem[], id: string): boolean {
  return items.some((item) => item.id === id);
}

export function toggleBookmarkItem(items: BookmarkItem[], id: string): BookmarkItem[] {
  if (hasBookmark(items, id)) {
    return items.filter((item) => item.id !== id);
  }
  return [{ id }, ...items];
}

export function updateBookmarkNote(
  items: BookmarkItem[],
  id: string,
  note: string,
): BookmarkItem[] {
  const trimmed = note.trim();
  return items.map((item) => {
    if (item.id !== id) return item;
    return trimmed ? { id: item.id, note: trimmed } : { id: item.id };
  });
}

export function removeBookmarkItem(items: BookmarkItem[], id: string): BookmarkItem[] {
  return items.filter((item) => item.id !== id);
}
