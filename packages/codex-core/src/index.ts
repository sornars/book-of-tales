export { CodexApp } from './components/CodexApp';
export {
  CornerFiligree,
  MiniRibbonIcon,
  SilkRibbonBookmark,
  WavyInkDivider,
} from './components/CodexOrnaments';
export { LinkedText } from './components/LinkedText';
export { DestinyFaceIcon } from './components/RichParagraphList';
export { CodexConfigProvider, useCodexConfig } from './context/CodexConfigContext';
export {
  useCodexSync,
  type CodexSyncState,
} from './hooks/useCodexSync';
export { useLocalStorage } from './hooks/useLocalStorage';
export { useModalBehavior } from './hooks/useModalBehavior';
export {
  usePwaUpdater,
  type PwaUpdateStatus,
  type PwaUpdaterState,
} from './hooks/usePwaUpdater';
export { useResolvedTheme } from './hooks/useResolvedTheme';
export {
  useSpeechReader,
  type ActiveSpeechEngine,
  type SpeechEnginePreference,
  type SpeechReaderState,
  type SpeechStatus,
} from './hooks/useSpeechReader';
export { useWakeLock } from './hooks/useWakeLock';
export {
  clearImportedCodex,
  loadImportedCodex,
  saveImportedCodex,
  validateTalesDataset,
  type CodexStorageOptions,
} from './lib/codexStorage';
export type { CodexSyncStatus, RemoteCodexMeta } from './lib/codexSync';
export {
  SPEECH_RATE_PRESETS,
  buildEntrySpeechChunks,
  buildOutcomeSpeechChunks,
  clampSpeechRate,
  cleanTextForSpeech,
  makeSpeechBlobCacheKey,
  pickPreferredVoice,
  splitIntoSpeechChunks,
  type EntrySpeechInput,
} from './lib/speech';
export {
  defaultNormalizeEntryId,
  findNearestEntries,
  getTaleEntry,
  loadCodexWithOrigin,
  normalizeEntryId,
  searchEntriesById,
  searchTales,
  shouldAutoJump,
  tokenizeWithRefs,
  type CodexOrigin,
  type LoadCodexOptions,
  type LoadedCodex,
} from './lib/talesLoader';
export type {
  AutoJumpMode,
  CodexOrnamentsConfig,
  ContextBarRenderProps,
  DatasetToggleConfig,
  EntryNavigationContext,
  ExtraHeaderTool,
  ExtraHeaderToolRenderProps,
  GameConfig,
  HomeViewRenderProps,
  LookupPrefixToggle,
  LookupToolAction,
  OutcomeAssistRenderProps,
  ReaderToggleConfig,
  RewardItemRenderContext,
  TableAssistConfig,
  TableAssistOption,
  TextSegment,
} from './types/config';
export type {
  BookmarkItem,
  FontScale,
  ResolvedTheme,
  RibbonColor,
  TaleChoice,
  TaleEntry,
  TaleOutcome,
  TalesDataset,
  ThemeMode,
} from './types/tale';
