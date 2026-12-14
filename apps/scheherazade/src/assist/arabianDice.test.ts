import { describe, expect, it } from 'vitest';
import type { TaleOutcome } from '@book-of-tales/core';
import {
  detectOutcomeRoller,
  parseD6Bracket,
  parseDestinyBracket,
  resolveD6Outcome,
  resolveDestinyOutcome,
  rollD6,
  rollDestinyDie,
  shiftParagraphId,
} from './arabianDice';

describe('shiftParagraphId', () => {
  it('shifts numeric paragraphs by -1, 0, +1 within [1, 2600]', () => {
    expect(shiftParagraphId('42', '-')).toBe('41');
    expect(shiftParagraphId('42', '0')).toBe('42');
    expect(shiftParagraphId('42', '+')).toBe('43');
  });

  it('respects min/max bounds and ignores non-numeric IDs', () => {
    expect(shiftParagraphId('1', '-')).toBeNull();
    expect(shiftParagraphId('1', '+')).toBe('2');
    expect(shiftParagraphId('2600', '+')).toBeNull();
    expect(shiftParagraphId('2600', '-')).toBe('2599');
    expect(shiftParagraphId('epilogue', '+')).toBeNull();
  });
});

describe('dice rollers', () => {
  it('maps RNG [0, 1) uniformly to Destiny Die faces and 1..6', () => {
    expect(rollDestinyDie(() => 0.0)).toBe('-');
    expect(rollDestinyDie(() => 0.4)).toBe('0');
    expect(rollDestinyDie(() => 0.9)).toBe('+');
    expect(rollD6(() => 0.0)).toBe(1);
    expect(rollD6(() => 0.99)).toBe(6);
  });
});

describe('bracket parsers and outcome resolution', () => {
  it('parses Destiny Die brackets including combos', () => {
    expect(parseDestinyBracket('−')).toEqual(['-']);
    expect(parseDestinyBracket('Blank (0)')).toEqual(['0']);
    expect(parseDestinyBracket('Plus')).toEqual(['+']);
    expect(parseDestinyBracket('-/0')).toEqual(['-', '0']);
    expect(parseDestinyBracket('0/+')).toEqual(['0', '+']);
    expect(parseDestinyBracket('1-2')).toBeNull();
  });

  it('parses d6 brackets including open bounds and single faces', () => {
    expect(parseD6Bracket('1–2')).toEqual({ min: 1, max: 2 });
    expect(parseD6Bracket('3 or 4')).toEqual({ min: 3, max: 4 });
    expect(parseD6Bracket('5+')).toEqual({
      min: 5,
      max: Number.POSITIVE_INFINITY,
      openHigh: true,
    });
    expect(parseD6Bracket('1 or less')).toEqual({
      min: Number.NEGATIVE_INFINITY,
      max: 1,
      openLow: true,
    });
    expect(parseD6Bracket('6')).toEqual({ min: 6, max: 6 });
    expect(parseD6Bracket('0')).toBeNull();
  });

  it('detects and resolves d6 outcome brackets with modifiers', () => {
    const outcomes: TaleOutcome[] = [
      { id: 'low', label: 'Die Roll', badge: '1–2', body: [], rewards: [], crossReferences: [] },
      { id: 'mid', label: 'Die Roll', badge: '3–4', body: [], rewards: [], crossReferences: [] },
      { id: 'high', label: 'Die Roll', badge: '5–6', body: [], rewards: [], crossReferences: [] },
    ];
    expect(detectOutcomeRoller(outcomes)?.kind).toBe('d6');
    expect(resolveD6Outcome(outcomes, 2, 0).matchedOutcomeId).toBe('low');
    expect(resolveD6Outcome(outcomes, 2, 1).matchedOutcomeId).toBe('mid');
    expect(resolveD6Outcome(outcomes, 6, 1).matchedOutcomeId).toBe('high');
  });

  it('detects and resolves Destiny Die outcome brackets', () => {
    const outcomes: TaleOutcome[] = [
      { id: 'm', label: 'Minus', badge: '−', body: [], rewards: [], crossReferences: [] },
      { id: 'b', label: 'Blank', badge: '0', body: [], rewards: [], crossReferences: [] },
      { id: 'p', label: 'Plus', badge: '+', body: [], rewards: [], crossReferences: [] },
    ];
    expect(detectOutcomeRoller(outcomes)?.kind).toBe('destiny');
    expect(resolveDestinyOutcome(outcomes, '-').matchedOutcomeId).toBe('m');
    expect(resolveDestinyOutcome(outcomes, '0').matchedOutcomeId).toBe('b');
    expect(resolveDestinyOutcome(outcomes, '+').matchedOutcomeId).toBe('p');
  });
});
