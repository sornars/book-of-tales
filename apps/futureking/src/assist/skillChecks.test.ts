import { describe, expect, it } from 'vitest';
import type { TaleOutcome } from '@book-of-tales/core';
import { SAMPLE_TALES } from '../data/sampleTales';
import {
  extractRolledSkillChecks,
  resolveSkillCheck,
  rollD6,
} from './skillChecks';

describe('extractRolledSkillChecks', () => {
  it('pairs rolled success and failure outcomes by skill name', () => {
    const pairs = extractRolledSkillChecks(SAMPLE_TALES.entries['1035'].outcomes);
    expect(pairs).toHaveLength(2);
    expect(pairs[0]).toMatchObject({
      skill: 'Sword & Shield',
      difficulty: '5',
      isCompositeTotal: false,
      successOutcome: { id: 'sword-shield-5' },
      failureOutcome: { id: 'sword-shield-failure' },
    });
    expect(pairs[1]).toMatchObject({
      skill: 'Honor',
      difficulty: '3 + Location #',
      isCompositeTotal: false,
      successOutcome: { id: 'honor-3-loc' },
      failureOutcome: { id: 'honor-failure' },
    });
  });

  it('excludes rank checks, automatic success, victory outcomes, and inline decisions', () => {
    const mixed: TaleOutcome[] = [
      {
        id: 'div-4',
        label: 'Divinity (4 Ranks or higher)',
        skill: 'Divinity',
        difficulty: '4 Ranks or higher',
        isFailure: false,
        body: ['Blessed.'],
        rewards: [],
        crossReferences: [],
      },
      {
        id: 'auto-1',
        label: 'Mounted (Automatic Success)',
        skill: 'Mounted',
        difficulty: 'Automatic Success',
        isFailure: false,
        body: ['Success.'],
        rewards: [],
        crossReferences: [],
      },
      {
        id: 'vic-1',
        label: 'Mounted Victory',
        skill: 'Mounted',
        isFailure: false,
        body: ['Victory.'],
        rewards: [],
        crossReferences: [],
      },
      {
        id: 'tot-1',
        label: 'Total Martial Skill (6 + Location #)',
        skill: 'Total Martial Skill',
        difficulty: '6 + Location #',
        isFailure: false,
        body: ['Fierce blow.'],
        rewards: [],
        crossReferences: [],
      },
      {
        id: 'tot-fail',
        label: 'Total Martial Skill (Failure)',
        skill: 'Total Martial Skill',
        isFailure: true,
        body: ['Defeated.'],
        rewards: [],
        crossReferences: [],
      },
    ];

    const pairs = extractRolledSkillChecks(mixed);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].skill).toBe('Total Martial Skill');
    expect(pairs[0].isCompositeTotal).toBe(true);
    expect(pairs[0].failureOutcome?.id).toBe('tot-fail');

    expect(extractRolledSkillChecks(SAMPLE_TALES.entries['1236'].outcomes)).toEqual([]);
  });
});

describe('resolveSkillCheck', () => {
  const pair = extractRolledSkillChecks(SAMPLE_TALES.entries['1035'].outcomes)[1];

  it('passes when total equals or exceeds target', () => {
    expect(resolveSkillCheck(pair, 4, 3, 7)).toEqual({
      skill: 'Honor',
      dieRoll: 4,
      skillRank: 3,
      total: 7,
      target: 7,
      passed: true,
      matchedOutcomeId: 'honor-3-loc',
    });
  });

  it('fails when total is below target and selects failure outcome', () => {
    expect(resolveSkillCheck(pair, 3, 2, 7)).toEqual({
      skill: 'Honor',
      dieRoll: 3,
      skillRank: 2,
      total: 5,
      target: 7,
      passed: false,
      matchedOutcomeId: 'honor-failure',
    });
  });
});

describe('rollD6', () => {
  it('returns integers in 1..6', () => {
    expect(rollD6(() => 0)).toBe(1);
    expect(rollD6(() => 0.9999)).toBe(6);
    for (let i = 0; i < 30; i += 1) {
      const n = rollD6();
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(6);
    }
  });
});
