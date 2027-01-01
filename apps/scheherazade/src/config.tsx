import { BookOpen, Compass, ScrollText } from 'lucide-react';
import type { GameConfig } from '@book-of-tales/core';
import { RulesReferenceModal } from './assist/RulesReferenceModal';
import { ArabianOutcomeAssist, ArabianContextBar, ArabianAssistProvider } from './assist/ArabianAssist';
import { EncounterMatrixModal } from './assist/EncounterMatrixModal';
import { SoloQuestsModal } from './assist/SoloQuestsModal';
import { ArabianHomeView } from './components/ArabianHomeView';
import { ArabianRewardPill } from './components/ArabianRewardPill';
import {
  ArabesqueCornerFiligree,
  ArabesqueSectionDivider,
} from './components/ArabesqueOrnaments';
import { SAMPLE_TALES } from './data/sampleTales';
import {
  applyAnniversary40Overlay,
  hasAnniversary40,
} from './lib/anniversary40';
import { resolveArabianLookupAction } from './lib/arabianLookup';
import { applyReplaceOtherToEntry } from './lib/replaceOther';
import {
  isSoloEntryId,
  normalizeArabianEntryId,
  tokenizeArabianRefs,
} from './lib/arabianRefs';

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
  formatEntryLabel: (id: string) => (isSoloEntryId(id) ? id : `#${id}`),
  tokenizeRefs: tokenizeArabianRefs,
  autoJumpMode: 'unique-prefix',
  autoJumpSettingLabel: 'Auto-jump on unique prefix',
  autoJumpSettingDescription:
    'Jump immediately when typed digits uniquely match one paragraph (174–2600 or SQ100–SQ1599).',
  quickJumpIds: [],
  lookupPlaceholder: 'Paragraph #',
  lookupPrefixToggle: {
    prefix: 'SQ',
    label: 'SQ',
    placeholder: 'Solo #',
    ariaLabel: 'Toggle Solo Quest (SQ) lookup prefix',
  },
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
  datasetToggles: [
    {
      id: 'anniversary40',
      label: '40th Anniversary Update Pack',
      description:
        'Enable new paragraphs (1299–1304, 2701–2907), Encounter Tables 89–112, Matrices P & Q, updated Matrix B/I cells, and 40th Anniversary rules. Off keeps the classic 2009 edition.',
      defaultEnabled: false,
      isAvailable: hasAnniversary40,
    },
  ],
  transformDataset: (rawDataset, enabledToggles) =>
    applyAnniversary40Overlay(rawDataset, Boolean(enabledToggles.anniversary40)),
  readerToggles: [
    {
      id: 'replace-other',
      label: 'Replace "the other" with encounter',
      description:
        'Substitute "the other" with the encountered entity (and match pronouns for female encounters) when jumping from Encounters & Matrices.',
      defaultEnabled: true,
    },
  ],
  transformEntry: (entry, { enabledReaderToggles, navigationContext }) => {
    const entity = navigationContext?.encounterEntity?.trim();
    if (!enabledReaderToggles['replace-other'] || !entity) {
      return { entry };
    }
    const { entry: transformed, changed } = applyReplaceOtherToEntry(entry, entity);
    if (!changed) {
      return { entry };
    }
    return {
      entry: transformed,
      activeBadge: `Reading as: ${navigationContext?.encounterLabel || entity}`,
    };
  },
  resolveLookupAction: resolveArabianLookupAction,
  extraHeaderTools: [
    {
      id: 'rules-reference',
      label: 'Rules Reference',
      ariaLabel: 'Open Rules Reference',
      icon: BookOpen,
      render: (props) => <RulesReferenceModal {...props} />,
    },
    {
      id: 'solo-quests',
      label: 'Solo Quests',
      ariaLabel: 'Open Solo Quests and Milestones',
      icon: ScrollText,
      render: (props) => <SoloQuestsModal {...props} />,
    },
    {
      id: 'encounter-matrix',
      label: 'Encounters & Matrices',
      ariaLabel: 'Open Encounter Tables and Reaction Matrices',
      icon: Compass,
      render: (props) => <EncounterMatrixModal {...props} />,
    },
  ],
  tableAssist: {
    settingLabel: 'Dice & Table Rollers',
    settingDescription:
      'Enable digital dice rollers across paragraphs, outcomes, and encounter tables. Turn off to roll physical dice only.',
    contextBarOptionId: 'destiny-bar',
    inlineRollOptionId: 'paragraph-rolls',
    outcomeAssistOptionId: 'outcome-roller',
    options: [
      {
        id: 'destiny-bar',
        label: 'Destiny Die Paragraph Shifter',
        description: 'Show the Destiny Die ±1 shifter bar and roller below the lookup bar.',
      },
      {
        id: 'paragraph-rolls',
        label: 'Paragraph & Choice Dice',
        description: 'Show inline 1d6, 2d6, and Destiny Die roll buttons inside entries and choices.',
      },
      {
        id: 'outcome-roller',
        label: 'Spoiler-Safe Outcome Roller',
        description: 'Show the Roll 1d6 / Destiny Die button above spoiler-protected outcome lists.',
      },
      {
        id: 'encounter-roller',
        label: 'Encounter Table Dice (1d6 / 1d12)',
        description: 'Show the modifier stepper and 1d6 / 1d12 roller in Encounter Tables.',
      },
      {
        id: 'matrix-destiny-roller',
        label: 'Matrix Destiny Die Roller',
        description: 'Show the Roll Destiny Die button when resolving Reaction Matrices.',
      },
    ],
    Provider: ArabianAssistProvider,
    renderContextBar: (props) => <ArabianContextBar {...props} />,
    renderOutcomeAssist: (props) => <ArabianOutcomeAssist {...props} />,
  },
};
