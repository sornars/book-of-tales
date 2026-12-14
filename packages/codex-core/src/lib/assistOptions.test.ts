import { describe, expect, it } from 'vitest';
import type { TableAssistConfig } from '../types/config';
import { isAssistFeatureEnabled, resolveAssistFlags } from './assistOptions';

const SAMPLE_CONFIG: TableAssistConfig = {
  settingLabel: 'Dice & Table Rollers',
  settingDescription: 'Grouped test rollers.',
  contextBarOptionId: 'destiny-bar',
  inlineRollOptionId: 'paragraph-rolls',
  outcomeAssistOptionId: 'outcome-roller',
  computedExtrasOptionId: 'computed-extras',
  options: [
    {
      id: 'destiny-bar',
      label: 'Destiny Bar',
      description: 'Bar roller.',
    },
    {
      id: 'paragraph-rolls',
      label: 'Paragraph Dice',
      description: 'Inline dice.',
    },
    {
      id: 'outcome-roller',
      label: 'Outcome Roller',
      description: 'Outcome button.',
    },
    {
      id: 'encounter-roller',
      label: 'Encounter Dice',
      description: 'Encounter modal dice.',
    },
    {
      id: 'computed-extras',
      label: 'Computed Extras',
      description: 'Disabled by default extra.',
      defaultEnabled: false,
    },
  ],
};

describe('assistOptions', () => {
  it('forces every feature off when parent toggle is disabled', () => {
    const flags = resolveAssistFlags(false, SAMPLE_CONFIG, {
      'destiny-bar': true,
      'paragraph-rolls': true,
      'computed-extras': true,
    });

    expect(flags.parentEnabled).toBe(false);
    expect(flags.contextBarEnabled).toBe(false);
    expect(flags.outcomeAssistEnabled).toBe(false);
    expect(flags.inlineRollEnabled).toBe(false);
    expect(flags.computedExtrasEnabled).toBe(false);
    expect(flags.anyEnabled).toBe(false);
    expect(flags.isOptionEnabled('encounter-roller')).toBe(false);
    expect(isAssistFeatureEnabled(false, undefined, SAMPLE_CONFIG, {})).toBe(false);
  });

  it('uses option defaults and treats unconfigured/unknown optionIds as enabled when parent is on', () => {
    const flags = resolveAssistFlags(true, SAMPLE_CONFIG, {});

    expect(flags.contextBarEnabled).toBe(true);
    expect(flags.inlineRollEnabled).toBe(true);
    expect(flags.outcomeAssistEnabled).toBe(true);
    expect(flags.computedExtrasEnabled).toBe(false);
    expect(flags.isOptionEnabled('encounter-roller')).toBe(true);
    expect(flags.isOptionEnabled('nonexistent-id')).toBe(true);
    expect(flags.anyEnabled).toBe(true);
  });

  it('respects individual sub-option overrides and computes anyEnabled accurately', () => {
    const partial = resolveAssistFlags(true, SAMPLE_CONFIG, {
      'destiny-bar': false,
      'paragraph-rolls': true,
      'outcome-roller': false,
      'encounter-roller': false,
      'computed-extras': true,
    });

    expect(partial.contextBarEnabled).toBe(false);
    expect(partial.inlineRollEnabled).toBe(true);
    expect(partial.outcomeAssistEnabled).toBe(false);
    expect(partial.isOptionEnabled('encounter-roller')).toBe(false);
    expect(partial.computedExtrasEnabled).toBe(true);
    expect(partial.anyEnabled).toBe(true);

    const allOff = resolveAssistFlags(true, SAMPLE_CONFIG, {
      'destiny-bar': false,
      'paragraph-rolls': false,
      'outcome-roller': false,
      'encounter-roller': false,
      'computed-extras': false,
    });

    expect(allOff.anyEnabled).toBe(false);
  });
});
