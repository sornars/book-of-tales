import type { BookmarkItem, RibbonColor } from '../types/tale';

export interface RibbonPalette {
  label: string;
  main: string;
  dark: string;
  highlight: string;
  trim: string;
}

export const RIBBON_PALETTES: Record<RibbonColor, RibbonPalette> = {
  crimson: {
    label: 'Crimson',
    main: '#8b1e28',
    dark: '#5e1118',
    highlight: '#b8323e',
    trim: '#d4aa54',
  },
  azure: {
    label: 'Azure',
    main: '#1e3f6e',
    dark: '#122848',
    highlight: '#3361a1',
    trim: '#d4aa54',
  },
  verdant: {
    label: 'Verdant',
    main: '#215437',
    dark: '#133622',
    highlight: '#337851',
    trim: '#d4aa54',
  },
  gold: {
    label: 'Or',
    main: '#b8892d',
    dark: '#805d18',
    highlight: '#dfba68',
    trim: '#f8ebd0',
  },
};

export const RIBBON_COLOR_OPTIONS: readonly RibbonColor[] = [
  'crimson',
  'azure',
  'verdant',
  'gold',
];

function isValidRibbonColor(value: unknown): value is RibbonColor {
  return (
    value === 'crimson' ||
    value === 'azure' ||
    value === 'verdant' ||
    value === 'gold'
  );
}

export function normalizeRibbonColor(value: unknown): RibbonColor {
  return isValidRibbonColor(value) ? value : 'crimson';
}

/**
 * Normalize persisted bookmark entries, migrating legacy string[] values
 * cleanly while preserving optional trimmed notes, ribbon colors, and deduplicating by id.
 */
export function normalizeBookmarks(raw: unknown): BookmarkItem[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const result: BookmarkItem[] = [];

  for (const item of raw) {
    let id = '';
    let note: string | undefined;
    let color: RibbonColor | undefined;

    if (typeof item === 'string') {
      id = item.trim();
    } else if (item && typeof item === 'object') {
      const candidate = item as { id?: unknown; note?: unknown; color?: unknown };
      if (typeof candidate.id === 'string') {
        id = candidate.id.trim();
      }
      if (typeof candidate.note === 'string') {
        const trimmedNote = candidate.note.trim();
        if (trimmedNote) {
          note = trimmedNote;
        }
      }
      if (isValidRibbonColor(candidate.color)) {
        color = candidate.color;
      }
    }

    if (!id || seen.has(id)) continue;
    seen.add(id);
    const normalized: BookmarkItem = { id };
    if (note) normalized.note = note;
    if (color) normalized.color = color;
    result.push(normalized);
  }

  return result;
}

export function getBookmarkItem(
  items: BookmarkItem[],
  id: string,
): BookmarkItem | undefined {
  return items.find((item) => item.id === id);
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
    const next: BookmarkItem = { id: item.id };
    if (trimmed) next.note = trimmed;
    if (item.color) next.color = item.color;
    return next;
  });
}

export function updateBookmarkColor(
  items: BookmarkItem[],
  id: string,
  color: RibbonColor,
): BookmarkItem[] {
  const validColor = normalizeRibbonColor(color);
  return items.map((item) => {
    if (item.id !== id) return item;
    return { ...item, color: validColor };
  });
}

export function removeBookmarkItem(items: BookmarkItem[], id: string): BookmarkItem[] {
  return items.filter((item) => item.id !== id);
}
