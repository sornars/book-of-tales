import { describe, expect, it } from 'vitest';
import { classifyArabianReward } from './arabianRewards';

describe('classifyArabianReward', () => {
  it('classifies Destiny (D), Story (S), and Wealth (W) tokens', () => {
    expect(classifyArabianReward('D1')).toEqual({
      kind: 'destiny',
      code: 'D1',
      detail: 'Destiny +1',
    });
    expect(classifyArabianReward('D+2')).toEqual({
      kind: 'destiny',
      code: 'D2',
      detail: 'Destiny +2',
    });
    expect(classifyArabianReward('S2')).toEqual({
      kind: 'story',
      code: 'S2',
      detail: 'Story +2',
    });
    expect(classifyArabianReward('W+1')).toEqual({
      kind: 'wealth-gain',
      code: 'W+1',
      detail: 'Wealth +1',
    });
    expect(classifyArabianReward('W-1')).toEqual({
      kind: 'wealth-loss',
      code: 'W-1',
      detail: 'Wealth -1',
    });
    expect(classifyArabianReward('W+2 (Rich)')).toEqual({
      kind: 'wealth-gain',
      code: 'W+2 (Rich)',
      detail: 'Wealth +2 (Rich)',
    });
    expect(classifyArabianReward('W=Poor')).toEqual({
      kind: 'wealth-set',
      code: 'W=Poor',
      detail: 'Wealth → Poor',
    });
  });

  it('classifies Solo Quest points (Q) and Milestone markers', () => {
    expect(classifyArabianReward('Q+1')).toEqual({
      kind: 'quest-gain',
      code: 'Q+1',
      detail: 'Quest +1',
    });
    expect(classifyArabianReward('Q+0')).toEqual({
      kind: 'quest-gain',
      code: 'Q+0',
      detail: 'Quest +0',
    });
    expect(classifyArabianReward('Q-1')).toEqual({
      kind: 'quest-loss',
      code: 'Q-1',
      detail: 'Quest -1',
    });
    expect(classifyArabianReward('Milestone 2: Tiflis')).toEqual({
      kind: 'milestone',
      code: 'Milestone 2: Tiflis',
      detail: 'Place Milestone 2 marker at Tiflis',
    });
  });

  it('classifies Treasures, Skills, and Solo Quest special objects', () => {
    expect(classifyArabianReward('GIANT DIAMONDS')).toEqual({
      kind: 'treasure',
      code: 'Giant Diamonds',
      detail: 'Treasure: Giant Diamonds',
    });
    expect(classifyArabianReward('Lose GIANT DIAMONDS')).toEqual({
      kind: 'treasure-loss',
      code: 'Lose Giant Diamonds',
      detail: 'Lose Treasure: Giant Diamonds',
    });
    expect(classifyArabianReward('LOSE SEAL RING')).toEqual({
      kind: 'treasure-loss',
      code: 'Lose Seal Ring',
      detail: 'Lose Treasure: Seal Ring',
    });
    expect(classifyArabianReward("BANKER'S GOLD")).toEqual({
      kind: 'treasure',
      code: "Banker's Gold",
      detail: "Treasure: Banker's Gold",
    });
    expect(classifyArabianReward('SWORD OF BLINDNESS')).toEqual({
      kind: 'treasure',
      code: 'Sword of Blindness',
      detail: 'Treasure: Sword of Blindness',
    });
    expect(classifyArabianReward('CELESTIAL PLANISPHERE')).toEqual({
      kind: 'treasure',
      code: 'Celestial Planisphere',
      detail: 'Treasure: Celestial Planisphere',
    });
    expect(classifyArabianReward('Treasure')).toEqual({
      kind: 'treasure',
      code: 'Treasure',
      detail: 'Treasure: Treasure',
    });
    expect(classifyArabianReward('Lose one Treasure')).toEqual({
      kind: 'treasure-loss',
      code: 'Lose one Treasure',
      detail: 'Lose Treasure: Treasure',
    });
    expect(classifyArabianReward('Robe of Honor')).toEqual({
      kind: 'treasure',
      code: 'Robe of Honor',
      detail: 'Treasure: Robe of Honor',
    });
    expect(classifyArabianReward('Lose Robe of Honor')).toEqual({
      kind: 'treasure-loss',
      code: 'Lose Robe of Honor',
      detail: 'Lose Treasure: Robe of Honor',
    });
    expect(classifyArabianReward('Magic Saddlebags')).toEqual({
      kind: 'treasure',
      code: 'Magic Saddlebags',
      detail: 'Treasure: Magic Saddlebags',
    });
    expect(classifyArabianReward('Magic Bead')).toEqual({
      kind: 'treasure',
      code: 'Magic Bead',
      detail: 'Treasure: Magic Bead',
    });
    expect(classifyArabianReward('Dendan Oil')).toEqual({
      kind: 'treasure',
      code: 'Dendan Oil',
      detail: 'Treasure: Dendan Oil',
    });
    expect(classifyArabianReward('Copper Drum')).toEqual({
      kind: 'treasure',
      code: 'Copper Drum',
      detail: 'Treasure: Copper Drum',
    });
    expect(classifyArabianReward('Magic')).toEqual({
      kind: 'skill',
      code: 'Magic',
      detail: 'Skill: Magic',
    });
    expect(classifyArabianReward('MAGIC')).toEqual({
      kind: 'skill',
      code: 'Magic',
      detail: 'Skill: Magic',
    });
    expect(classifyArabianReward('ENDURING HARDSHIP')).toEqual({
      kind: 'skill',
      code: 'Enduring Hardship',
      detail: 'Skill: Enduring Hardship',
    });
    expect(classifyArabianReward('Quick Thinking')).toEqual({
      kind: 'skill',
      code: 'Quick Thinking',
      detail: 'Skill: Quick Thinking',
    });
    expect(classifyArabianReward('Gain any one skill')).toEqual({
      kind: 'skill',
      code: 'Gain any one skill',
      detail: 'Skill: any one skill',
    });
    expect(classifyArabianReward('Lose Piety')).toEqual({
      kind: 'skill-loss',
      code: 'Lose Piety',
      detail: 'Lose Skill: Piety',
    });
    expect(classifyArabianReward('Lose ENDURING HARDSHIP')).toEqual({
      kind: 'skill-loss',
      code: 'Lose Enduring Hardship',
      detail: 'Lose Skill: Enduring Hardship',
    });
  });

  it('classifies base and Solo Quest Statuses and losses', () => {
    expect(classifyArabianReward('Wounded')).toEqual({
      kind: 'status',
      code: 'Wounded',
      detail: 'Status: Wounded',
    });
    expect(classifyArabianReward('Blessed')).toEqual({
      kind: 'status',
      code: 'Blessed',
      detail: 'Status: Blessed',
    });
    expect(classifyArabianReward('Grief-Stricken (1 turn)')).toEqual({
      kind: 'status',
      code: 'Grief-Stricken (1 turn)',
      detail: 'Status: Grief-Stricken',
    });
    expect(classifyArabianReward('Pursued (THUGS)')).toEqual({
      kind: 'status',
      code: 'Pursued (Thugs)',
      detail: 'Status: Pursued',
    });
    expect(classifyArabianReward('ACCOMPANIED: HECTOR')).toEqual({
      kind: 'status',
      code: 'Accompanied: Hector',
      detail: 'Status: Accompanied: Hector',
    });
    expect(classifyArabianReward('Lose Imprisoned')).toEqual({
      kind: 'status-loss',
      code: 'Lose Imprisoned',
      detail: 'Lose Status: Imprisoned',
    });
    expect(classifyArabianReward('Lose Guided')).toEqual({
      kind: 'status-loss',
      code: 'Lose Guided',
      detail: 'Lose Status: Guided',
    });
    expect(classifyArabianReward('Lose Accompanied: Ali')).toEqual({
      kind: 'status-loss',
      code: 'Lose Accompanied: Ali',
      detail: 'Lose Status: Accompanied: Ali',
    });
  });

  it('leaves instructions and cross-references as other', () => {
    expect(classifyArabianReward('Move to any coastal space')).toEqual({
      kind: 'other',
      code: 'Move to any coastal space',
      detail: 'Move to any coastal space',
    });
    expect(classifyArabianReward('See 42')).toEqual({
      kind: 'other',
      code: 'See 42',
      detail: 'See 42',
    });
  });
});
