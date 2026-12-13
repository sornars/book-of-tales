export interface TaleChoice {
  text: string;
  targetId: string;
  requiresCondition?: boolean;
}

export interface TaleOutcome {
  id: string;
  label: string;
  skill?: string;
  difficulty?: string;
  badge?: string;
  isFailure?: boolean;
  body: string[];
  rewards: string[];
  crossReferences: string[];
}

export interface TaleEntry {
  id: string;
  title?: string;
  page: number;
  condition?: string;
  paragraphs: string[];
  choices: TaleChoice[];
  skillPrompt?: string;
  rewards?: string[];
  outcomes: TaleOutcome[];
  rawText?: string;
}

export interface TalesDataset {
  meta: {
    gameId?: string;
    title: string;
    source: 'sample' | 'extracted';
    entryCount: number;
    generatedAt: string;
  };
  entries: Record<string, TaleEntry>;
  extras?: Record<string, unknown>;
}

export type ThemeMode = 'system' | 'parchment' | 'candlelight';
export type ResolvedTheme = 'parchment' | 'candlelight';
export type FontScale = 'sm' | 'md' | 'lg';

export type RibbonColor = 'crimson' | 'azure' | 'verdant' | 'gold';

export interface BookmarkItem {
  id: string;
  note?: string;
  color?: RibbonColor;
}
