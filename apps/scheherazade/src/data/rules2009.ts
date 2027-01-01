import type { Anniversary40Rules } from '../lib/anniversary40';

/**
 * Concise, original tabletop quick-reference summary for the classic
 * 2009 Z-Man Games edition of Tales of the Arabian Nights.
 */
export const RULES_2009: Anniversary40Rules = {
  title: 'Tales of the Arabian Nights — 2009 Edition Quick Reference',
  intro:
    'Core turn flow, movement rates, and encounter rules for the classic 2009 Z-Man edition.',
  sections: [
    {
      heading: 'Setup & Secret Goals',
      body: [
        'Each player begins in Baghdad at Poor wealth with 3 different starting skills (Talent side up), 1 face-up Quest card, and concealed Victory tokens totaling exactly 20 (any split of Destiny and Story points).',
        'Set the Morning marker beside the shuffled Encounter deck, shuffle Treasures face-down, and sort Status cards face-up by type.',
      ],
    },
    {
      heading: 'Turn Sequence',
      body: [
        '1. Pass the Book of Tales left (Reader) and Reaction Matrix right (Matrix Reader). In a 2-player game, your opponent handles both.',
        '2. Announce any active Treasure or Status effects before moving.',
        '3. Move your character up to your Wealth Track allowance, or stay in your current space.',
        '4. Resolve your encounter (draw an Encounter card, or read the paragraph directly if on a Place of Power).',
        '5. Optionally play a matching City card, check Quest completion, sell Treasures if in a city, and declare victory if in Baghdad with both secret goals met.',
      ],
    },
    {
      heading: 'Movement & Wealth Track',
      body: [
        'When combining land (dashed) and sea (solid) routes in one turn, total spaces cannot exceed your higher rate, and spaces on the slower route cannot exceed its own limit.',
        'Wealth cannot drop below Beggar (ignore losses if already Beggar). Reaching Fabulous requires owning at least one Treasure; losing your last Treasure drops you straight back to Princely.',
      ],
      table: {
        headers: ['Wealth', 'Land', 'Sea'],
        rows: [
          ['Beggar', '3', '2'],
          ['Penniless', '3', '2'],
          ['Poor (Start)', '3', '2'],
          ['Respectable', '4', '4'],
          ['Rich', '4', '4'],
          ['Princely', '3', '5'],
          ['Fabulous (Treasure req.)', '2', '6'],
        ],
      },
    },
    {
      heading: 'Time of Day & Encounter Cards',
      body: [
        'Reshuffling the Encounter deck advances the Time of Day marker: Morning → Noon (1st reshuffle) → Night (2nd reshuffle; stays on Night thereafter).',
        'Character cards use the current Time of Day icon (Morning, Noon, or Night). Terrain cards match your current terrain symbol, or send you straight to Reaction Matrix N.',
        'City cards resolve their bottom paragraph immediately. You may then keep the card and later discard it when ending an encounter phase in the named city to roll 1d6 for its listed reward (plus any special encounter it triggers).',
      ],
    },
    {
      heading: 'Resolving Encounters & Destiny Die',
      body: [
        'On an Encounter Chart, roll 1d6 + space gem/city number + Destiny bonus (+1 at 3–4 Destiny points, +2 at 5+). Totals over 12 count as 12.',
        'Read the matching Reaction Matrix (A–O) options aloud and pick one reaction. In the 2009 edition, Court is only available against a character of the opposite gender.',
        'Roll the Destiny Die to select the Result Paragraph: minus (−) subtracts 1, blank keeps the matrix number, and plus (+) adds 1.',
      ],
    },
    {
      heading: 'Skills & Master Skills',
      body: [
        'The Reader reads the intro paragraph and lists all skill, status, or treasure headings before reading any outcomes. Pick one eligible heading (or No Skill). Headings marked (mandatory) must be chosen if you qualify.',
        'If you have a Master skill, the Reader checks N−1, N, and N+1 before you roll the Destiny Die. If your Master skill appears in one or more of them, you may choose to use it directly (without the Reader revealing whether it is mandatory).',
        'Gaining a skill you already hold at Talent flips it to Master; losing a Master skill flips it back to Talent.',
      ],
    },
    {
      heading: 'Places of Power',
      body: [
        'Places of Power cannot be entered by normal movement unless your Destination marker is placed there via an "opportunity to enter" (or an effect moves you there directly). Only one Destination marker may be on the board at a time.',
        'When ending a turn on a Place of Power, do not draw an Encounter card—resolve its printed paragraph immediately, then exit along the one-way arrow.',
      ],
    },
    {
      heading: 'Death & Winning the Game',
      body: [
        'If your character dies, return to Baghdad at Poor wealth and discard your Origin, Destination, and Quest markers, all Statuses, and all Treasures. You keep your Skills, Destiny points, and Story points.',
        'To win, reach Baghdad with both secret goals met (or exceeded) and survive an encounter there, then declare victory. Every other player gets one final turn to finish and reach Baghdad. Ties break by most Statuses, then most Skills, then shared victory.',
      ],
    },
  ],
};
