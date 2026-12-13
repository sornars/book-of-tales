import { describe, expect, it } from 'vitest';
import { evaluateDifficulty, evaluateReward } from './formulaEval';

describe('evaluateDifficulty', () => {
  it('evaluates static numeric difficulties', () => {
    expect(evaluateDifficulty('5', { locationNumber: null, currentAge: null })).toEqual({
      resolved: 5,
      formula: '5',
      isDynamic: false,
    });
  });

  it('evaluates Location # and Current Age # formulas when set or unset', () => {
    expect(
      evaluateDifficulty('3 + Location #', { locationNumber: 4, currentAge: 2 }),
    ).toEqual({
      resolved: 7,
      formula: '3 + Location #',
      missing: undefined,
      isDynamic: true,
    });

    expect(
      evaluateDifficulty('3 + Location #', { locationNumber: null, currentAge: 2 }),
    ).toEqual({
      resolved: null,
      formula: '3 + Location #',
      missing: 'location',
      isDynamic: true,
    });

    expect(
      evaluateDifficulty('5 + Current Age #', { locationNumber: 1, currentAge: 3 }),
    ).toEqual({
      resolved: 8,
      formula: '5 + Current Age #',
      missing: undefined,
      isDynamic: true,
    });

    expect(
      evaluateDifficulty('4 + Age #', { locationNumber: 1, currentAge: null }),
    ).toEqual({
      resolved: null,
      formula: '4 + Age #',
      missing: 'age',
      isDynamic: true,
    });
  });

  it('returns null for non-rolled thresholds and special destination rules', () => {
    const ctx = { locationNumber: 4, currentAge: 2 };
    expect(evaluateDifficulty('4 Ranks or higher', ctx)).toBeNull();
    expect(evaluateDifficulty('0 - 2 Ranks', ctx)).toBeNull();
    expect(evaluateDifficulty('Automatic Success', ctx)).toBeNull();
    expect(evaluateDifficulty('12 or higher', ctx)).toBeNull();
    expect(evaluateDifficulty('7 - 11', ctx)).toBeNull();
    expect(evaluateDifficulty('4 + Location # of Destination City', ctx)).toBeNull();
  });
});

describe('evaluateReward', () => {
  it('evaluates dynamic Gain Destiny formulas', () => {
    const ctx = { locationNumber: 4, currentAge: 2 };
    expect(evaluateReward('Gain Destiny = Location #', ctx)?.resolved).toBe(4);
    expect(evaluateReward('Gain Destiny = 2 + Location #', ctx)?.resolved).toBe(6);
    expect(evaluateReward('Gain Destiny = 2 + Location Number', ctx)?.resolved).toBe(6);
    expect(evaluateReward('Gain Destiny = Age #', ctx)?.resolved).toBe(2);
    expect(evaluateReward('Gain Destiny = 1 + Current Age #', ctx)?.resolved).toBe(3);
    expect(evaluateReward('Gain Destiny = 1 + Age #', ctx)?.resolved).toBe(3);
  });

  it('flags missing variable when context is unset', () => {
    expect(
      evaluateReward('Gain Destiny = Location #', {
        locationNumber: null,
        currentAge: null,
      }),
    ).toEqual({
      resolved: null,
      formula: 'Gain Destiny = Location #',
      missing: 'location',
      isDynamic: true,
    });
  });

  it('returns null for non-formula rewards', () => {
    const ctx = { locationNumber: 4, currentAge: 2 };
    expect(evaluateReward('Gain 3 Destiny', ctx)).toBeNull();
    expect(evaluateReward('1 Martial Skill of your choice', ctx)).toBeNull();
    expect(evaluateReward('Story Token #29', ctx)).toBeNull();
  });
});
