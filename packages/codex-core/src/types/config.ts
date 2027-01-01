import type { ComponentType, ReactNode } from 'react';
import type { BookmarkItem, TaleEntry, TaleOutcome, TalesDataset } from './tale';

export interface TextSegment {
  type: 'text' | 'ref' | 'highlight';
  value: string;
  id?: string;
  variant?: 'treasure' | 'skill' | 'status';
}

export type AutoJumpMode = 'fixed-length' | 'unique-prefix' | 'manual';

export interface LookupPrefixToggle {
  prefix: string;
  label: string;
  placeholder: string;
  ariaLabel?: string;
}

export interface LookupToolAction {
  toolId: string;
  payload?: unknown;
  badge: string;
  label: string;
}

export interface EntryNavigationContext {
  encounterEntity?: string;
  encounterLabel?: string;
}

export interface ReaderToggleConfig {
  id: string;
  label: string;
  description: string;
  defaultEnabled?: boolean;
}

export interface DatasetToggleConfig {
  id: string;
  label: string;
  description: string;
  defaultEnabled?: boolean;
  isAvailable: (rawDataset: TalesDataset) => boolean;
}

export interface ExtraHeaderToolRenderProps {
  dataset: TalesDataset;
  activeId: string;
  assistEnabled: boolean;
  isAssistOptionEnabled: (optionId: string) => boolean;
  enabledDatasetToggles?: Record<string, boolean>;
  toolPayload?: unknown;
  onNavigate: (id: string, context?: EntryNavigationContext) => void;
  onClose: () => void;
}

export interface ExtraHeaderTool {
  id: string;
  label: string;
  ariaLabel?: string;
  icon: ComponentType<{ className?: string }>;
  isAvailable?: (context: {
    dataset: TalesDataset;
    enabledDatasetToggles?: Record<string, boolean>;
  }) => boolean;
  render: (props: ExtraHeaderToolRenderProps) => ReactNode;
}

export interface HomeViewRenderProps {
  dataset: TalesDataset;
  codexOrigin: 'indexeddb' | 'local-file' | 'sample';
  availableIds: Set<string>;
  recentIds: string[];
  bookmarks: BookmarkItem[];
  enabledDatasetToggles?: Record<string, boolean>;
  onNavigate: (id: string) => void;
  onOpenCodexManager: () => void;
  onOpenTool: (toolId: string) => void;
}

export interface OutcomeAssistRenderProps {
  outcomes: TaleOutcome[];
  entryId: string;
  onRevealOutcome: (outcomeId: string | null) => void;
}

export interface ContextBarRenderProps {
  dataset: TalesDataset;
  activeId: string;
  availableIds: Set<string>;
  onNavigate: (id: string) => void;
}

export interface RewardItemRenderContext {
  availableIds: Set<string>;
  onNavigate: (id: string) => void;
  showComputed: boolean;
}

export interface TableAssistOption {
  id: string;
  label: string;
  description: string;
  defaultEnabled?: boolean;
}

export interface TableAssistConfig {
  settingLabel: string;
  settingDescription: string;
  options?: TableAssistOption[];
  contextBarOptionId?: string;
  outcomeAssistOptionId?: string;
  inlineRollOptionId?: string;
  computedExtrasOptionId?: string;
  renderContextBar?: (props: ContextBarRenderProps) => ReactNode;
  renderOutcomeAssist?: (props: OutcomeAssistRenderProps) => ReactNode;
  renderOutcomeDifficultyExtra?: (outcome: TaleOutcome) => ReactNode;
  renderRewardExtra?: (reward: string) => ReactNode;
  Provider?: ComponentType<{ enabled: boolean; children: ReactNode }>;
}

export interface CodexOrnamentsConfig {
  CornerFiligree?: ComponentType<{ className?: string }>;
  SectionDivider?: ComponentType;
}

export interface GameConfig {
  gameId: string;
  allowMissingGameId?: boolean;
  appTitle: string;
  appSubtitle: string;
  defaultEntryId: string;
  storagePrefix: string;
  dbName: string;
  defaultDatasetTitle: string;
  sampleDataset: TalesDataset;
  themeMetaColors: {
    parchment: string;
    candlelight: string;
  };
  themeLabels?: {
    parchment: string;
    candlelight: string;
  };
  normalizeEntryId: (input: string) => string;
  formatEntryLabel: (id: string) => string;
  tokenizeRefs: (text: string) => TextSegment[];
  autoJumpMode: AutoJumpMode;
  autoJumpFixedLength?: number;
  autoJumpSettingLabel?: string;
  autoJumpSettingDescription?: string;
  quickJumpIds: string[];
  lookupPlaceholder: string;
  lookupPrefixToggle?: LookupPrefixToggle;
  pageLabelPrefix?: string;
  bookmarkNotePlaceholder?: string;
  sampleNotFoundHelp?: ReactNode;
  renderHomeView?: (props: HomeViewRenderProps) => ReactNode;
  renderRewardItem?: (reward: string, context: RewardItemRenderContext) => ReactNode;
  extraHeaderTools?: ExtraHeaderTool[];
  resolveLookupAction?: (query: string, dataset: TalesDataset) => LookupToolAction | null;
  readerToggles?: ReaderToggleConfig[];
  transformEntry?: (
    entry: TaleEntry,
    context: {
      enabledReaderToggles: Record<string, boolean>;
      navigationContext?: EntryNavigationContext | null;
    },
  ) => { entry: TaleEntry; activeBadge?: string };
  datasetToggles?: DatasetToggleConfig[];
  transformDataset?: (
    rawDataset: TalesDataset,
    enabledToggles: Record<string, boolean>,
  ) => TalesDataset;
  tableAssist?: TableAssistConfig;
  ornaments?: CodexOrnamentsConfig;
}
