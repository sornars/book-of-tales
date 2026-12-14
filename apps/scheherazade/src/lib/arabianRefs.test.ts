import { describe, expect, it } from 'vitest';
import { normalizeArabianEntryId, tokenizeArabianRefs } from './arabianRefs';

describe('normalizeArabianEntryId', () => {
  it('strips leading hash, whitespace, and leading zeros from numeric IDs', () => {
    expect(normalizeArabianEntryId('  #042 ')).toBe('42');
    expect(normalizeArabianEntryId('1')).toBe('1');
    expect(normalizeArabianEntryId('2533')).toBe('2533');
  });
});

describe('tokenizeArabianRefs', () => {
  it('links See, Go to, Turn to, paragraph, and parenthetical numeric references', () => {
    expect(tokenizeArabianRefs('See 42 or go to 118.')).toEqual([
      { type: 'text', value: 'See ' },
      { type: 'ref', value: '42', id: '42' },
      { type: 'text', value: ' or go to ' },
      { type: 'ref', value: '118', id: '118' },
      { type: 'text', value: '.' },
    ]);

    expect(tokenizeArabianRefs('Read paragraph 1205 or turn immediately to 3 (#2).')).toEqual([
      { type: 'text', value: 'Read paragraph ' },
      { type: 'ref', value: '1205', id: '1205' },
      { type: 'text', value: ' or turn immediately to ' },
      { type: 'ref', value: '3', id: '3' },
      { type: 'text', value: ' (#' },
      { type: 'ref', value: '2', id: '2' },
      { type: 'text', value: ').' },
    ]);
  });

  it('supports para. and see also variants', () => {
    expect(tokenizeArabianRefs('Follow para. 9 and see also 2600.')).toEqual([
      { type: 'text', value: 'Follow para. ' },
      { type: 'ref', value: '9', id: '9' },
      { type: 'text', value: ' and see also ' },
      { type: 'ref', value: '2600', id: '2600' },
      { type: 'text', value: '.' },
    ]);
  });

  it('ignores reward tokens, dice ranges, zero, and out-of-range numbers', () => {
    const text = 'Gain D1, S2, W+1, roll 1d6 (1-2), skip (0) and (2601), gain 2 Destiny.';
    expect(tokenizeArabianRefs(text)).toEqual([{ type: 'text', value: text }]);
  });
});
