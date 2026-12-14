import {
  normalizeEntryId,
  tokenizeWithRefs,
  type GameConfig,
} from '@book-of-tales/core';
import {
  ArthurianAssistProvider,
  ArthurianContextBar,
  ArthurianOutcomeAssist,
  ArthurianOutcomeDifficultyExtra,
  ArthurianRewardExtra,
} from './assist/ArthurianAssist';
import { SAMPLE_TALES } from './data/sampleTales';

export const futureKingConfig: GameConfig = {
  gameId: 'arthurian',
  allowMissingGameId: true,
  appTitle: 'Future King',
  appSubtitle: 'Book of Tales Companion',
  defaultEntryId: '1000',
  storagePrefix: 'fk-',
  dbName: 'futureking-codex',
  defaultDatasetTitle: 'Tales of the Arthurian Knights — Book of Tales',
  sampleDataset: SAMPLE_TALES,
  themeMetaColors: {
    parchment: '#6d1b20',
    candlelight: '#2c1816',
  },
  normalizeEntryId,
  formatEntryLabel: (id: string) => (id === 'epilogue' ? 'Epilogue' : `#${id}`),
  tokenizeRefs: tokenizeWithRefs,
  autoJumpMode: 'fixed-length',
  autoJumpFixedLength: 4,
  autoJumpSettingLabel: 'Auto-jump on 4 digits',
  autoJumpSettingDescription:
    'Jump immediately when 4 digits match an entry (helpful on iOS numeric keypad).',
  quickJumpIds: ['1000', 'epilogue'],
  lookupPlaceholder: 'Entry # (1035)',
  pageLabelPrefix: 'Folio p.',
  bookmarkNotePlaceholder: 'Quest or knight note...',
  sampleNotFoundHelp: (
    <>
      This codex is currently running with the built-in <strong>Sample Codex</strong>{' '}
      (entries <code>1000</code>, <code>1001</code>, <code>1003</code>,{' '}
      <code>1035</code>, <code>1236</code>, and <code>epilogue</code>). Import your{' '}
      <code>tales.json</code> in Settings to unlock the full Book of Tales.
    </>
  ),
  tableAssist: {
    settingLabel: 'Skill Check & # Calculator',
    settingDescription:
      'Show Age/Loc # bar, calculated difficulties, and interactive d6 roller.',
    contextBarOptionId: 'context-bar',
    computedExtrasOptionId: 'context-bar',
    outcomeAssistOptionId: 'skill-roller',
    inlineRollOptionId: 'skill-roller',
    options: [
      {
        id: 'context-bar',
        label: 'Age / Location # Bar & Formulas',
        description: 'Show the Current Age / Location # bar and resolved dynamic values.',
      },
      {
        id: 'skill-roller',
        label: 'Skill Check & Die Rollers',
        description: 'Show interactive 1d6 skill check and inline die roll buttons.',
      },
    ],
    Provider: ArthurianAssistProvider,
    renderContextBar: () => <ArthurianContextBar />,
    renderOutcomeAssist: (props) => <ArthurianOutcomeAssist {...props} />,
    renderOutcomeDifficultyExtra: (outcome) => (
      <ArthurianOutcomeDifficultyExtra outcome={outcome} />
    ),
    renderRewardExtra: (reward) => <ArthurianRewardExtra reward={reward} />,
  },
};
