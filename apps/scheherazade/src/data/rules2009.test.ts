import { describe, expect, it } from 'vitest';
import { RULES_2009 } from './rules2009';

describe('RULES_2009', () => {
  it('provides concise 2009 edition reference sections with no empty content', () => {
    expect(RULES_2009.title.length).toBeGreaterThan(0);
    expect(RULES_2009.sections.length).toBe(8);
    for (const section of RULES_2009.sections) {
      expect(section.heading.length).toBeGreaterThan(0);
      expect(section.body.length).toBeGreaterThan(0);
    }
  });

  it('includes the exact 7-tier Wealth Track land and sea movement table', () => {
    const movement = RULES_2009.sections.find(
      (s) => s.heading === 'Movement & Wealth Track',
    );
    expect(movement?.table).toBeDefined();
    expect(movement?.table?.headers).toEqual(['Wealth', 'Land', 'Sea']);
    expect(movement?.table?.rows).toEqual([
      ['Beggar', '3', '2'],
      ['Penniless', '3', '2'],
      ['Poor (Start)', '3', '2'],
      ['Respectable', '4', '4'],
      ['Rich', '4', '4'],
      ['Princely', '3', '5'],
      ['Fabulous (Treasure req.)', '2', '6'],
    ]);
  });
});
