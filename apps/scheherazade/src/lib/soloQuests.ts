import type { TalesDataset } from '@book-of-tales/core';

export interface SoloMilestone {
  number: number;
  entryId: string;
  title?: string;
}

export interface SoloQuest {
  number: number;
  title: string;
  startPage: number;
  startEntryId: string;
  deathEntryId: string;
  endingsEntryId?: string;
  endingsEntryIds?: string[];
  milestones: SoloMilestone[];
}

export function extractSoloQuests(dataset: TalesDataset): SoloQuest[] {
  const raw = dataset.extras?.soloQuests;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(
    (item): item is SoloQuest =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as SoloQuest).number === 'number' &&
      typeof (item as SoloQuest).title === 'string' &&
      typeof (item as SoloQuest).startEntryId === 'string' &&
      Array.isArray((item as SoloQuest).milestones),
  );
}

export function findQuestForEntryId(
  quests: SoloQuest[],
  entryId: string,
): SoloQuest | null {
  const match = /^SQ(\d{3,4})$/i.exec(entryId.trim());
  if (!match) {
    return null;
  }
  const questNum = Math.floor(Number(match[1]) / 100);
  return quests.find((q) => q.number === questNum) ?? null;
}

export function getQuestEndingsIds(quest: SoloQuest): string[] {
  if (Array.isArray(quest.endingsEntryIds) && quest.endingsEntryIds.length > 0) {
    return quest.endingsEntryIds;
  }
  return quest.endingsEntryId ? [quest.endingsEntryId] : [];
}
