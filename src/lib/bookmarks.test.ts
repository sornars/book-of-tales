import { describe, expect, it } from 'vitest';
import {
  hasBookmark,
  normalizeBookmarks,
  removeBookmarkItem,
  toggleBookmarkItem,
  updateBookmarkNote,
} from './bookmarks';

describe('bookmark helpers', () => {
  it('migrates legacy string[] bookmarks and deduplicates ids', () => {
    const normalized = normalizeBookmarks([
      '1035',
      { id: '1236', note: "  Gawain's Quest  " },
      '1035',
      { id: 'epilogue', note: '   ' },
      { bad: true },
      '',
    ]);

    expect(normalized).toEqual([
      { id: '1035' },
      { id: '1236', note: "Gawain's Quest" },
      { id: 'epilogue' },
    ]);
  });

  it('toggles bookmarks cleanly and checks membership', () => {
    let items = normalizeBookmarks(['1000']);
    expect(hasBookmark(items, '1000')).toBe(true);
    expect(hasBookmark(items, '1035')).toBe(false);

    items = toggleBookmarkItem(items, '1035');
    expect(items).toEqual([{ id: '1035' }, { id: '1000' }]);

    items = toggleBookmarkItem(items, '1035');
    expect(items).toEqual([{ id: '1000' }]);
  });

  it('updates or clears a bookmark note and removes entries by id', () => {
    let items = normalizeBookmarks(['1035', '1236']);
    items = updateBookmarkNote(items, '1035', '  Paused combat  ');
    expect(items).toEqual([{ id: '1035', note: 'Paused combat' }, { id: '1236' }]);

    items = updateBookmarkNote(items, '1035', '   ');
    expect(items).toEqual([{ id: '1035' }, { id: '1236' }]);

    items = removeBookmarkItem(items, '1035');
    expect(items).toEqual([{ id: '1236' }]);
  });
});
