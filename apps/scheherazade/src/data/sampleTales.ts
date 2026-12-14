import type { TalesDataset } from '@book-of-tales/core';

/**
 * Original Arabian Nights sample entries modeling the Book of Tales structure:
 * paragraph IDs 1..2533, consecutive IDs for Destiny Die ±1 shifting, 1d6 and
 * Destiny Die outcome brackets, Skill/Master/Otherwise outcomes, D/S/W± rewards,
 * and unique-prefix lookup collisions (1204 / 1205).
 */
export const SAMPLE_TALES: TalesDataset = {
  meta: {
    gameId: 'arabian',
    title: 'Tales of the Arabian Nights — Sample Codex',
    source: 'sample',
    entryCount: 7,
    generatedAt: '2026-01-01T00:00:00.000Z',
  },
  entries: {
    '1': {
      id: '1',
      title: '1 — The Brass Gate of Baghdad',
      page: 1,
      paragraphs: [
        'Lanterns sway above the copper bazaar as evening calls drift from the minarets. At the Brass Gate, a silk-robed chronicler beckons you beside a fountain of carved alabaster, offering a choice of roads before moonrise.',
      ],
      choices: [
        {
          text: 'Join the spice merchant’s caravan setting out at dusk.',
          targetId: '2',
        },
        {
          text: 'Seek audience in the Vizier’s lamp-lit courtyard.',
          targetId: '42',
        },
      ],
      outcomes: [],
    },
    '2': {
      id: '2',
      title: '2 — The Spice Merchant’s Caravan',
      page: 1,
      paragraphs: [
        'Camels kneel along the stone quay while porters bind cedar chests etched with stars. Midway across the canal bridge, a wheel cracks beneath a load of saffron and myrrh. Roll one die to learn how fortune turns.',
      ],
      choices: [],
      skillPrompt: 'Roll 1d6 and reveal only the matching bracket:',
      outcomes: [
        {
          id: 'd6-1-2',
          label: 'Die Roll',
          badge: '1–2',
          body: [
            'The axle snaps cleanly and the spice jars tumble into the reeds. You spend the watch hauling crates from the mud while merchants murmur of ill omens. See 3.',
          ],
          rewards: ['S1', 'W-1'],
          crossReferences: ['3'],
        },
        {
          id: 'd6-3-4',
          label: 'Die Roll',
          badge: '3–4',
          body: [
            'With steady hands you brace the cart with rope and timber until the caravan master brings spare iron pins. In gratitude, he shares dried figs and a traveler’s map. Go to 42.',
          ],
          rewards: ['D1', 'S1'],
          crossReferences: ['42'],
        },
        {
          id: 'd6-5-6',
          label: 'Die Roll',
          badge: '5–6',
          body: [
            'You catch the swaying chest before a single grain spills, discovering a gilded astrolabe tucked beneath the linen wraps. The merchant presses silver into your sash. See 3.',
          ],
          rewards: ['D1', 'S1', 'W+1'],
          crossReferences: ['3'],
        },
      ],
    },
    '3': {
      id: '3',
      title: '3 — The Moonlit Rooftops',
      page: 2,
      condition:
        'If you are Pursued, resolve the Destiny Die roll below with caution; otherwise, enjoy the cool night breeze above the souk.',
      paragraphs: [
        'From the terraced roofs of Baghdad, every dome gleams like hammered silver. A courier’s whistle echoes down the alleyways—cast the Destiny Die to see whose path crosses yours.',
      ],
      choices: [],
      skillPrompt: 'Roll the Destiny Die (− / 0 / +):',
      outcomes: [
        {
          id: 'destiny-minus',
          label: 'Minus',
          badge: '−',
          body: [
            'A watchman’s lantern catches your cloak on the parapet, forcing a hasty leap into a courtyard of startled peacocks. See 42.',
          ],
          rewards: ['S1', 'W-1', 'Pursued'],
          crossReferences: ['42'],
        },
        {
          id: 'destiny-blank',
          label: 'Blank',
          badge: '0',
          body: [
            'You wait motionless behind a chimney pot until the patrol passes, memorising the secret alleys toward the lamp-maker’s quarter. Read paragraph 118.',
          ],
          rewards: ['D1', 'S1'],
          crossReferences: ['118'],
        },
        {
          id: 'destiny-plus',
          label: 'Plus',
          badge: '+',
          body: [
            'A kindly astrologer invites you onto his balcony to read the auspicious conjunction of Jupiter and Venus, whispering a benediction for your journey. See 42.',
          ],
          rewards: ['D2', 'S1', 'Blessed'],
          crossReferences: ['42'],
        },
      ],
    },
    '42': {
      id: '42',
      title: '42 — The Court of the Vizier',
      page: 14,
      paragraphs: [
        'Marble pillars reflect the glow of a hundred brass censers. Before the Vizier’s cushioned throne stands an automaton nightingale that refuses to sing unless addressed in the old tongue.',
      ],
      choices: [],
      skillPrompt: 'Reveal the highest matching Talent or fallback below:',
      outcomes: [
        {
          id: 'magic-master',
          label: 'Magic',
          skill: 'Magic',
          badge: 'Master',
          body: [
            'You trace a sigil of harmony in the air; the mechanical bird spreads golden wings and sings an ancient ballad of Solomon, astonishing the entire divan. Read paragraph 118.',
          ],
          rewards: ['D2', 'S2', 'W+1'],
          crossReferences: ['118'],
        },
        {
          id: 'storytelling-skill',
          label: 'Storytelling',
          skill: 'Storytelling',
          badge: 'Skill',
          body: [
            'Though the bird remains silent, you weave a witty fable of kings and parrots that wins warm laughter from the Vizier. Turn to 118.',
          ],
          rewards: ['D1', 'S1'],
          crossReferences: ['118'],
        },
        {
          id: 'otherwise',
          label: 'Otherwise',
          body: [
            'Your halting phrase draws a polite bow from the chamberlain, who escorts you toward the quiet archives beyond the garden. Go to 1204.',
          ],
          rewards: ['S1'],
          crossReferences: ['1204'],
        },
      ],
    },
    '118': {
      id: '118',
      title: '118 — The Lamp-Maker’s Vault',
      page: 38,
      paragraphs: [
        'Beneath cedar shelves lined with hammered copper and cobalt glass, an old artisan polishes a seven-spouted lamp. Recognizing your seal, he entrusts you with a brass compass pointing toward the western dunes. Go to 1204.',
      ],
      choices: [],
      rewards: ['D1', 'S2', 'W+2', 'Magic'],
      outcomes: [],
    },
    '1204': {
      id: '1204',
      title: '1204 — The Whispering Dunes',
      page: 196,
      paragraphs: [
        'Beyond the date palms, crimson sand rises in long waves beneath a sapphire sky. Notice how typing "120" waits for the fourth digit because both 1204 and 1205 exist—and tapping Destiny Die + shifts directly to 1205.',
      ],
      choices: [
        {
          text: 'Follow the compass needle over the final ridge.',
          targetId: '1205',
        },
      ],
      outcomes: [],
    },
    '1205': {
      id: '1205',
      title: '1205 — The Oasis of Ten Thousand Stars',
      page: 196,
      paragraphs: [
        'In a sheltered basin of spring-fed pools, travelers from Basra, Samarkand, and Cairo trade wondrous tales beneath the Milky Way. When dawn gilds the palms, you turn your steps back toward the city gates. Go to 1.',
      ],
      choices: [],
      rewards: ['D3', 'S2', 'W=Rich', 'Storytelling'],
      outcomes: [],
    },
  },
  extras: {
    encounterTables: {
      '1': {
        id: '1',
        kind: 'encounter',
        rows: [
          { roll: 1, label: 'Spice Caravan', matrix: 'A' },
          { roll: 2, label: 'Gate Chronicler', matrix: 'A' },
          { roll: 3, label: 'Roof Watchman', matrix: 'A' },
          { roll: 4, label: 'Saffron Factor', matrix: 'A' },
          { roll: 5, label: 'Lantern Bearer', matrix: 'B' },
          { roll: 6, label: 'Star Astrologer', matrix: 'A' },
          { roll: 7, label: 'Spice Caravan', matrix: 'A' },
          { roll: 8, label: 'Lamp Artisan', matrix: 'B' },
          { roll: 9, label: 'Dune Compass', matrix: 'B' },
          { roll: 10, label: 'Gate Chronicler', matrix: 'A' },
          { roll: 11, label: 'Oasis Scholar', matrix: 'B' },
          { roll: 12, label: 'Star Astrologer', matrix: 'A' },
        ],
      },
      '84': {
        id: '84',
        kind: 'adjective',
        matrix: 'B',
        rows: [
          { roll: 1, label: 'Gilded', matrix: 'B' },
          { roll: 2, label: 'Lantern', matrix: 'B' },
          { roll: 3, label: 'Lamp', matrix: 'B' },
          { roll: 4, label: 'Saffron', matrix: 'B' },
          { roll: 5, label: 'Dune', matrix: 'B' },
          { roll: 6, label: 'Oasis', matrix: 'B' },
          { roll: 7, label: 'Gilded', matrix: 'B' },
          { roll: 8, label: 'Lantern', matrix: 'B' },
          { roll: 9, label: 'Lamp', matrix: 'B' },
          { roll: 10, label: 'Saffron', matrix: 'B' },
          { roll: 11, label: 'Dune', matrix: 'B' },
          { roll: 12, label: 'Oasis', matrix: 'B' },
        ],
      },
    },
    reactionMatrices: {
      A: {
        id: 'A',
        actions: ['Converse', 'Join', 'Evade', 'Observe'],
        rows: [
          { label: 'Spice Caravan', cells: [2, 2, 3, 1] },
          { label: 'Gate Chronicler', cells: [1, 42, 3, 1] },
          { label: 'Roof Watchman', cells: [3, 42, 3, 118] },
          { label: 'Saffron Factor', cells: [2, 42, 118, 2] },
          { label: 'Star Astrologer', cells: [3, 1205, 1, 3] },
        ],
      },
      B: {
        id: 'B',
        actions: ['Inspect', 'Ask', 'Bypass', 'Follow'],
        rows: [
          { label: 'Lantern', cells: [1, 42, 3, 118] },
          { label: 'Lamp', cells: [118, 42, null, 1204] },
          { label: 'Dune', cells: [1204, 1205, 3, 1204] },
          { label: 'Oasis', cells: [1205, 118, 1, 1205] },
          { label: 'Gilded', cells: [2, 118, 3, 1205] },
          { label: 'Saffron', cells: [2, 42, 118, 1204] },
        ],
      },
    },
  },
};
