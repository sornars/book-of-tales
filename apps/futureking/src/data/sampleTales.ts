import type { TalesDataset } from '@book-of-tales/core';

/**
 * Original Arthurian demo entries modeling every structural pattern of the Book of Tales
 * (Story Token preambles, branching choices, `*` special choices, skill checks with
 * location-modified difficulties, inline decision branches, bracketed rewards, and Epilogue).
 */
export const SAMPLE_TALES: TalesDataset = {
  meta: {
    gameId: 'arthurian',
    title: 'Tales of the Arthurian Knights — Sample Codex',
    source: 'sample',
    entryCount: 6,
    generatedAt: '2026-01-01T00:00:00.000Z',
  },
  entries: {
    '1000': {
      id: '1000',
      title: '1000 — The Summons of Camelot',
      page: 1,
      paragraphs: [
        'Torchlight flickers across the oak beams of the Great Hall as the Knights of the Round Table gather before dawn. A silver horn echoes beyond the southern ramparts, heralding riders returning from the borderlands with urgent tidings.',
        'At the high dais, Arthur raises his hand for silence. "The realm tests every vow we have sworn," he declares. "Seek renown across Logres and the wild marches, and bring back deeds worthy of song."',
      ],
      choices: [
        {
          text: 'You may follow the silver horn toward the mist-bound ford.',
          targetId: '1001',
        },
        {
          text: 'You may ride by night to the old stone watchtower in the fens.',
          targetId: '1003',
        },
      ],
      outcomes: [],
    },
    '1001': {
      id: '1001',
      title: '1001 — The Ford of Iron Mist',
      page: 1,
      paragraphs: [
        'By midday the road dips into a shallow valley choked with white vapor. Beside a mossy boundary stone stands a herald bearing a torn crimson pennant, his horse lathered from a long gallop.',
        '"A challenger bars the bridge ahead," the herald warns, gesturing toward the river mist. "Yet rumors also speak of an enchanted lantern hidden beneath the willow roots nearby."',
      ],
      choices: [
        {
          text: 'You may ride boldly onto the bridge to confront the challenger.',
          targetId: '1035',
        },
        {
          text: 'You may search the willow roots beside the riverbank.',
          targetId: '1236',
        },
        {
          text: 'You may examine the old watchtower sigil on the herald’s cloak.',
          targetId: '1003',
          requiresCondition: true,
        },
      ],
      outcomes: [],
    },
    '1003': {
      id: '1003',
      title: '1003 — The Lantern of the Fens',
      page: 2,
      condition:
        'If you have Story Token #29, discard the "Blessed" Feature Card, draw a new Feature Card, and then turn to the new Encounter Number. Otherwise, continue reading below.',
      paragraphs: [
        'Pale marsh-lights drift above the reeds as your steed picks a careful path along the sunken causeway. At the ruin’s threshold hangs an iron brazier burning with blue flame that casts no heat.',
        'A hooded keeper steps from the archway, holding two keys—one wrought of hammered bronze, the other carved from pale hawthorn wood.',
      ],
      choices: [
        {
          text: 'You may take the bronze key and march toward the contested bridge.',
          targetId: '1035',
        },
        {
          text: 'You may accept the hawthorn key and follow the keeper inside.',
          targetId: '1236',
        },
      ],
      outcomes: [],
    },
    '1035': {
      id: '1035',
      title: '1035 — The Gauntlet on the Bridge',
      page: 10,
      paragraphs: [
        'A knight in blackened mail blocks the narrow span, his visor lowered and his kite shield painted with three golden crows. He plants his greatsword before him and bids you name your purpose.',
      ],
      choices: [],
      skillPrompt:
        'You may use Sword & Shield to duel him for passage, or you may use Honor to remind him of the chivalric truce.',
      outcomes: [
        {
          id: 'sword-shield-5',
          label: 'Sword & Shield (5)',
          skill: 'Sword & Shield',
          difficulty: '5',
          isFailure: false,
          body: [
            'Steel rings across the stonework as you parry his opening sweep and drive him back toward the parapet. Finding a gap in his guard, you disarm his blade into the rushes. He salutes your prowess and yields the span.',
          ],
          rewards: ['Gain 3 Destiny', '1 Martial Skill of your choice', '1 Rank of Romance'],
          crossReferences: [],
        },
        {
          id: 'sword-shield-failure',
          label: 'Sword & Shield (Failure)',
          skill: 'Sword & Shield',
          isFailure: true,
          body: [
            'The bridge stones turn slick beneath your boots. His shield bash catches your shoulder and sends you staggering back to the near bank, nursing bruised ribs while he laughs behind his helm.',
          ],
          rewards: ['Gain Sword & Shield'],
          crossReferences: [],
        },
        {
          id: 'honor-3-loc',
          label: 'Honor (3 + Location #)',
          skill: 'Honor',
          difficulty: '3 + Location #',
          isFailure: false,
          body: [
            'Lowering your blade, you invoke the ancient hospitality of the marches and offer safe escort across the valley. Moved by your courtesy, the knight unlaces his helm and presses a sealed letter into your gauntlet, pointing you toward the willow hollow (1236).',
          ],
          rewards: [
            'Gain Destiny = 1 + Location #',
            '1 Courtly Skill of your choice',
            '1 Treasure',
          ],
          crossReferences: ['1236'],
        },
        {
          id: 'honor-failure',
          label: 'Honor (Failure)',
          skill: 'Honor',
          isFailure: true,
          body: [
            'Your appeal falls on hardened ears. Unwilling to heed words of peace, the sentry strikes the flat of his blade against your shield and orders you from the crossing.',
          ],
          rewards: ['Gain Honor', 'Become Scorned'],
          crossReferences: [],
        },
      ],
    },
    '1236': {
      id: '1236',
      title: '1236 — The Oath Beneath the Willows',
      page: 50,
      paragraphs: [
        'Beneath the drooping boughs sits a circle of mossy stones encircling a mirror-still spring. A travelling chronicler warms her hands over a tiny brazier and invites you to judge a riddle before sunset.',
        '"Tell me, noble rider," she asks softly, "when a promise binds two rival houses, which should prevail?"',
      ],
      choices: [],
      skillPrompt:
        'You may decree that the oath binds "from dawn until dusk," declare that it holds "from dusk until dawn," or "ask the chronicler to choose." Afterwards, read the appropriate section below.',
      outcomes: [
        {
          id: 'dawn-until-dusk',
          label: 'From dawn until dusk',
          body: [
            'You rule in favor of open daylight so every witness may see justice upheld. The chronicler bows her head and inks your judgment into her vellum roll.',
          ],
          rewards: ['Gain 1 Destiny', '1 Rank of Renown', 'Become Covetous'],
          crossReferences: [],
        },
        {
          id: 'dusk-until-dawn',
          label: 'From dusk until dawn',
          body: [
            'You favor quiet counsel beneath the stars, sparing both houses public humiliation. The chronicler nods thoughtfully, sealing the scroll with dark wax.',
          ],
          rewards: ['Gain 1 Destiny', '1 Rank of Romance', 'Become Licentious'],
          crossReferences: [],
        },
        {
          id: 'chronicler-choose',
          label: 'Ask the chronicler to choose',
          body: [
            'Recognizing that wisdom belongs to those who bear the memory of the realm, you yield the verdict to her. A warm lantern-glow settles over the spring as she offers to guide your next steps—or points back to the Round Table (1000).',
          ],
          rewards: ['Gain 2 Destiny', '1 Rank of Divinity or Romance', 'Become Accompanied'],
          crossReferences: ['1000'],
        },
      ],
    },
    epilogue: {
      id: 'epilogue',
      title: 'Epilogue — The Twilight of Camelot',
      page: 384,
      paragraphs: [
        'As winter settles across Britain, riders converge once more on the citadel to weigh the deeds of every knight.',
        'Afterwards, every Knight at Camelot scores 3 Destiny. Each Knight also scores Destiny equal to their highest Rank of Renown and their highest Skill Rank (or number of Skills at Rank 2 or higher).',
        'Total the Ranks of Divinity, Romance, and Villainy achieved across all players and read the matching chronicle below.',
      ],
      choices: [],
      skillPrompt: 'Select the highest aggregate Renown path across all Knights:',
      outcomes: [
        {
          id: 'epilogue-divinity',
          label: 'Divinity',
          body: [
            'Though years pass and banners fade, tales of the sacred quest endure in abbey and hall alike.',
          ],
          rewards: ['Every Knight with 6 Ranks of Divinity scores 3 Destiny'],
          crossReferences: [],
        },
        {
          id: 'epilogue-romance',
          label: 'Romance',
          body: [
            'Songs of chivalry and steadfast devotion echo from Cornwall to the northern hills, inspiring a new generation to take up the lance.',
          ],
          rewards: ['Every Knight with 6 Ranks of Romance scores 3 Destiny'],
          crossReferences: [],
        },
        {
          id: 'epilogue-villainy',
          label: 'Villainy',
          body: [
            'Rival warlords carve the realm into contested baronies, and the boldest captains seize whatever fortune favors.',
          ],
          rewards: ['Every Knight with 6 Ranks of Villainy scores 3 Destiny'],
          crossReferences: [],
        },
      ],
    },
  },
};
