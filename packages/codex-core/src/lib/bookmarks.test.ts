import { describe, expect, it } from 'vitest';
import {
  getBookmarkItem,
  hasBookmark,
  normalizeBookmarks,
  normalizeRibbonColor,
  removeBookmarkItem,
  toggleBookmarkItem,
  updateBookmarkColor,
  updateBookmarkNote,
} from './bookmarks';

describe('bookmark helpers', () => {
  it('migrates legacy string[] bookmarks, preserves valid ribbon colors, and deduplicates ids', () => {
    const normalized = normalizeBookmarks([
      '1035',
      { id: '1236', note: "  Gawain's Quest  ", color: 'azure' },
      '1035',
      { id: 'epilogue', note: '   ', color: 'invalid-color' },
      { bad: true },
      '',
    ]);

    expect(normalized).toEqual([
      { id: '1035' },
      { id: '1236', note: "Gawain's Quest", color: 'azure' },
      { id: 'epilogue' },
    ]);
  });

  it('normalizes ribbon colors with crimson fallback', () => {
    expect(normalizeRibbonColor('azure')).toBe('azure');
    expect(normalizeRibbonColor('verdant')).toBe('verdant');
    expect(normalizeRibbonColor('gold')).toBe('gold');
    expect(normalizeRibbonColor('crimson')).toBe('crimson');
    expect(normalizeRibbonColor('purple')).toBe('crimson');
    expect(normalizeRibbonColor(undefined)).toBe('crimson');
  });

  it('toggles bookmarks cleanly and finds entries by id', () => {
    let items = normalizeBookmarks(['1000']);
    expect(hasBookmark(items, '1000')).toBe(true);
    expect(hasBookmark(items, '1035')).toBe(false);
    expect(getBookmarkItem(items, '1000')).toEqual({ id: '1000' });

    items = toggleBookmarkItem(items, '1035');
    expect(items).toEqual([{ id: '1035' }, { id: '1000' }]);

    items = toggleBookmarkItem(items, '1035');
    expect(items).toEqual([{ id: '1000' }]);
  });

  it('updates bookmark color and preserves color across note edits', () => {
    let items = normalizeBookmarks(['1035', '1236']);
    items = updateBookmarkColor(items, '1035', 'verdant');
    expect(getBookmarkItem(items, '1035')).toEqual({ id: '1035', color: 'verdant' });

    items = updateBookmarkNote(items, '1035', '  Paused combat  ');
    expect(items).toEqual([
      { id: '1035', note: 'Paused combat', color: 'verdant' },
      { id: '1236' },
    ]);

    items = updateBookmarkNote(items, '1035', '   ');
    expect(items).toEqual([{ id: '1035', color: 'verdant' }, { id: '1236' }]);

    items = removeBookmarkItem(items, '1035');
    expect(items).toEqual([{ id: '1236' }]);
  });
});
