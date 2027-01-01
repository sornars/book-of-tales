import type { TalesDataset } from '@book-of-tales/core';

export const CANONICAL_ARABIAN_SKILLS = [
  'Acting and Disguise',
  'Appearance',
  'Bargaining and Evaluation',
  'Beguiling',
  'Courtly Graces',
  'Enduring Hardship',
  'Luck',
  'Magic',
  'Piety',
  'Quick Thinking',
  'Scholarship',
  'Seamanship',
  'Seduction',
  'Stealth and Stealing',
  'Storytelling',
  'Weapon Use',
  'Wilderness Lore',
  'Wisdom',
] as const;

const CANONICAL_SKILL_MAP = new Map<string, string>(
  CANONICAL_ARABIAN_SKILLS.map((skill) => [skill.toLowerCase(), skill]),
);

export interface MasterSkillOption {
  skill: string;
  /** Numeric-ascending paragraph IDs among [N-1, N, N+1] listing this skill. */
  paragraphIds: string[];
}

/**
 * Extract canonical Arabian Nights skills from a single outcome heading label.
 * Strips parenthetical modifiers (like "(mandatory)") so mandatory status is never leaked,
 * preserves skills containing "and" (e.g. "Acting and Disguise"), and strictly rejects
 * statuses, treasures ("Magic Lamp", "Magic Saddlebags"), quests ("Seeking Wisdom"),
 * and "No Skill".
 */
export function extractSkillsFromOutcomeLabel(label: string): string[] {
  if (!label) return [];
  const withoutParens = label.replace(/\([^)]*\)/g, ' ');
  const found = new Set<string>();

  for (const segment of withoutParens.split(/[,;/]/)) {
    for (const part of segment.split(/\bor\b/i)) {
      const normalized = part.trim().replace(/\s+/g, ' ').toLowerCase();
      const canonical = CANONICAL_SKILL_MAP.get(normalized);
      if (canonical) {
        found.add(canonical);
      }
    }
  }

  return Array.from(found);
}

/**
 * Inspect the three Reaction Matrix candidate paragraphs [N-1, N, N+1] and return
 * canonical skills listed in any of their outcomes, sorted alphabetically by skill.
 */
export function findMasterSkillsForMatrixBase(
  dataset: TalesDataset,
  baseParagraph: number,
): MasterSkillOption[] {
  const bySkill = new Map<string, Set<string>>();
  const candidates = [baseParagraph - 1, baseParagraph, baseParagraph + 1];

  for (const candidateNum of candidates) {
    const id = String(candidateNum);
    if (!Object.hasOwn(dataset.entries, id)) continue;
    const entry = dataset.entries[id];
    for (const outcome of entry.outcomes) {
      for (const skill of extractSkillsFromOutcomeLabel(outcome.label)) {
        let idSet = bySkill.get(skill);
        if (!idSet) {
          idSet = new Set<string>();
          bySkill.set(skill, idSet);
        }
        idSet.add(id);
      }
    }
  }

  return Array.from(bySkill.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([skill, ids]) => ({
      skill,
      paragraphIds: Array.from(ids).sort((a, b) => Number(a) - Number(b)),
    }));
}
