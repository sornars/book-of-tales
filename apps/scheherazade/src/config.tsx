import { Compass } from 'lucide-react';
import type { GameConfig } from '@book-of-tales/core';
import { ArabianOutcomeAssist, ArabianContextBar, ArabianAssistProvider } from './assist/ArabianAssist';
import { EncounterMatrixModal } from './assist/EncounterMatrixModal';
import { ArabianHomeView } from './components/ArabianHomeView';
import { ArabianRewardPill } from './components/ArabianRewardPill';
import {
  ArabesqueCornerFiligree,
  ArabesqueSectionDivider,
} from './components/ArabesqueOrnaments';
import { SAMPLE_TALES } from './data/sampleTales';
import { normalizeArabianEntryId, tokenizeArabianRefs } from './lib/arabianRefs';

export const scheherazadeConfig: GameConfig = {
  gameId: 'arabian',
  allowMissingGameId: false,
  appTitle: 'Scheherazade',
  appSubtitle: 'Book of Tales Companion',
  defaultEntryId: '',
  storagePrefix: 'sch-',
  dbName: 'scheherazade-codex',
  defaultDatasetTitle: 'Tales of the Arabian Nights — Book of Tales',
  sampleDataset: SAMPLE_TALES,
  themeMetaColors: {
    parchment: '#173a6e',
    candlelight: '#0e1a36',
  },
  themeLabels: {
    parchment: 'Parchment',
    candlelight: 'Starlit',
  },
  normalizeEntryId: normalizeArabianEntryId,
  formatEntryLabel: (id: string) => `#${id}`,
  tokenizeRefs: tokenizeArabianRefs,
  autoJumpMode: 'unique-prefix',
  autoJumpSettingLabel: 'Auto-jump on unique prefix',
  autoJumpSettingDescription:
    'Jump immediately when typed digits uniquely match one paragraph (174–2600).',
  quickJumpIds: [],
  lookupPlaceholder: 'Paragraph # (174–2600)',
  pageLabelPrefix: 'Book p.',
  bookmarkNotePlaceholder: 'Story, quest, or encounter note...',
  sampleNotFoundHelp: (
    <>
      This codex is currently running with the built-in <strong>Sample Codex</strong>{' '}
      (paragraphs <code>1</code>, <code>2</code>, <code>3</code>, <code>42</code>,{' '}
      <code>118</code>, <code>1204</code>, and <code>1205</code>). Import your{' '}
      <code>tales.json</code> in Settings to unlock all paragraphs (174–2600).
    </>
  ),
  renderHomeView: (props) => <ArabianHomeView {...props} />,
  renderRewardItem: (reward, context) => (
    <ArabianRewardPill reward={reward} context={context} />
  ),
  ornaments: {
    CornerFiligree: ArabesqueCornerFiligree,
    SectionDivider: ArabesqueSectionDivider,
  },
  extraHeaderTools: [
    {
      id: 'encounter-matrix',
      label: 'Encounters & Matrices',
      ariaLabel: 'Open Encounter Tables and Reaction Matrices',
      icon: Compass,
      render: (props) => <EncounterMatrixModal {...props} />,
    },
  ],
  tableAssist: {
    settingLabel: 'Destiny Die & Outcome Roller',
    settingDescription:
      'Show Destiny Die ±1 shifter bar and spoiler-safe 1d6 / Destiny Die outcome rollers.',
    Provider: ArabianAssistProvider,
    renderContextBar: (props) => <ArabianContextBar {...props} />,
    renderOutcomeAssist: (props) => <ArabianOutcomeAssist {...props} />,
  },
};
