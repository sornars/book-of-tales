import { describe, expect, it } from 'vitest';
import {
  isSoloEntryId,
  normalizeArabianEntryId,
  tokenizeArabianRefs,
} from './arabianRefs';

describe('normalizeArabianEntryId', () => {
  it('strips leading hash, whitespace, and leading zeros from numeric IDs', () => {
    expect(normalizeArabianEntryId('  #042 ')).toBe('42');
    expect(normalizeArabianEntryId('1')).toBe('1');
    expect(normalizeArabianEntryId('2533')).toBe('2533');
  });

  it('normalizes Solo Quest SQ entry IDs', () => {
    expect(normalizeArabianEntryId('sq101')).toBe('SQ101');
    expect(normalizeArabianEntryId('#SQ 1147')).toBe('SQ1147');
    expect(isSoloEntryId('SQ101')).toBe(true);
    expect(isSoloEntryId('sq1599')).toBe(true);
    expect(isSoloEntryId('174')).toBe(false);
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

  it('supports para. and see also variants including 40th Anniversary IDs', () => {
    expect(tokenizeArabianRefs('Follow para. 9 and see also 2600 or go to 2862.')).toEqual([
      { type: 'text', value: 'Follow para. ' },
      { type: 'ref', value: '9', id: '9' },
      { type: 'text', value: ' and see also ' },
      { type: 'ref', value: '2600', id: '2600' },
      { type: 'text', value: ' or go to ' },
      { type: 'ref', value: '2862', id: '2862' },
      { type: 'text', value: '.' },
    ]);
  });

  it('ignores reward tokens, dice ranges, zero, and out-of-range numbers', () => {
    const text = 'Gain D1, S2, W+1, Q+2, roll 1d6 (1-2), skip (0) and (3050), gain 2 Destiny.';
    expect(tokenizeArabianRefs(text)).toEqual([{ type: 'text', value: text }]);
  });

  it('links Solo Quest SQ references alongside numeric references', () => {
    expect(
      tokenizeArabianRefs('Go to paragraph SQ102, (sq105), or Death: go to paragraph SQ799.'),
    ).toEqual([
      { type: 'text', value: 'Go to paragraph ' },
      { type: 'ref', value: 'SQ102', id: 'SQ102' },
      { type: 'text', value: ', (' },
      { type: 'ref', value: 'sq105', id: 'SQ105' },
      { type: 'text', value: '), or Death: go to paragraph ' },
      { type: 'ref', value: 'SQ799', id: 'SQ799' },
      { type: 'text', value: '.' },
    ]);
  });

  it('highlights special objects, known treasures, and skills while ignoring structural headers and plain prose', () => {
    expect(
      tokenizeArabianRefs(
        'If you have the CELESTIAL PLANISPHERE or the MAGIC LAMP, gain Robe of Honor or Giant Diamond.',
      ),
    ).toEqual([
      { type: 'text', value: 'If you have the ' },
      { type: 'highlight', value: 'Celestial Planisphere', variant: 'treasure' },
      { type: 'text', value: ' or the ' },
      { type: 'highlight', value: 'Magic Lamp', variant: 'treasure' },
      { type: 'text', value: ', gain ' },
      { type: 'highlight', value: 'Robe of Honor', variant: 'treasure' },
      { type: 'text', value: ' or ' },
      { type: 'highlight', value: 'Giant Diamond', variant: 'treasure' },
      { type: 'text', value: '.' },
    ]);

    expect(
      tokenizeArabianRefs('Use WEAPON USE, MAGIC, or Enduring Hardship!'),
    ).toEqual([
      { type: 'text', value: 'Use ' },
      { type: 'highlight', value: 'Weapon Use', variant: 'skill' },
      { type: 'text', value: ', ' },
      { type: 'highlight', value: 'Magic', variant: 'skill' },
      { type: 'text', value: ', or ' },
      { type: 'highlight', value: 'Enduring Hardship', variant: 'skill' },
      { type: 'text', value: '!' },
    ]);

    const plain = 'SPECTACULARLY SUCCESSFUL after finding a giant diamond. Magic is rare.';
    expect(tokenizeArabianRefs(plain)).toEqual([{ type: 'text', value: plain }]);
  });

  it('highlights unambiguous inline statuses without matching normal prose', () => {
    expect(
      tokenizeArabianRefs(
        'If you have Nemesis or if you have Guided, Beast Form, or Under Geas.',
      ),
    ).toEqual([
      { type: 'text', value: 'If you have ' },
      { type: 'highlight', value: 'Nemesis', variant: 'status' },
      { type: 'text', value: ' or if you have ' },
      { type: 'highlight', value: 'Guided', variant: 'status' },
      { type: 'text', value: ', ' },
      { type: 'highlight', value: 'Beast Form', variant: 'status' },
      { type: 'text', value: ', or ' },
      { type: 'highlight', value: 'Under Geas', variant: 'status' },
      { type: 'text', value: '.' },
    ]);

    const prose = 'The Sultan of Baghdad arrived late in the night.';
    expect(tokenizeArabianRefs(prose)).toEqual([{ type: 'text', value: prose }]);
  });
});
