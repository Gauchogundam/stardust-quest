import type { Skin } from '../types';

const PH = 'PLACEHOLDER';

// Spec wording is kept as written. "Why we do this" text and credible sources are TBD.
const why = (spec: string) =>
  `${PH}: Katja's "why we do this" text, with credible sources, goes here (TBD). From the Stardust Method page: "${spec}"`;

export const steps: Skin['steps'] = {
  meditate: {
    name: 'Meditate',
    icon: '🧘',
    summary: 'Meditate and gather stardust to you.',
    short: 'Short: TBD (placeholder: 5 minutes)',
    long: 'Long: 15 minutes',
    why: why('The stardust meter is your energy for the day.'),
  },
  momentum: {
    name: 'Momentum',
    icon: '🪄',
    summary: 'Charge your magic wand with music. Music helps build positive momentum.',
    short: `Short: TBD (placeholder: charge for 3 minutes)`,
    long: `Long: TBD (placeholder: charge for 10 minutes)`,
    why: why('Charging the wand gives a 2x multiplier on the points, coins or charges you earn from everything else that day.'),
  },
  elixir: {
    name: 'Elixir',
    icon: '🧪',
    summary: 'Refill your magic and feel your body. Drinking water, eating healthy. Your water bottle is your mana potion.',
    short: 'Short: TBD (placeholder: just the water)',
    long: 'Long: TBD (placeholder: water and food)',
    why: why('Refill your magic and feel your body.'),
  },
  movement: {
    name: 'Movement',
    icon: '🤸',
    summary: 'A stretching routine (TBD, Katja will come back to it).',
    short: 'Short: TBD (placeholder: 3 moves)',
    long: 'Long: TBD (placeholder: 5 moves)',
    why: why('Inspired by the eight brocades (Baduanjin) and other sources that say to move your spine in certain ways every day.'),
    moves: [
      `Move 1 (${PH})`,
      `Move 2 (${PH})`,
      `Move 3 (${PH})`,
      `Move 4 (${PH})`,
      `Move 5 (${PH})`,
    ],
  },
  transformation: {
    name: 'Transformation Spell',
    icon: '👗',
    summary: 'Dress for what you want to feel and who you want to be.',
    short: 'Short: TBD (placeholder: name the feeling)',
    long: 'Long: TBD (placeholder: name the feeling and the outfit)',
    why: why('Dress for what you want to feel and who you want to be.'),
  },
  spell: {
    name: 'Spell of the Day',
    icon: '📜',
    summary: 'Pick one tool or spell from the tool list, and it becomes your task for the day.',
    short: 'Short: TBD (placeholder: pick a tool)',
    long: 'Long: TBD (placeholder: pick a tool)',
    why: why('Pick one tool or spell from the tool list, and it becomes your task for the day.'),
  },
  starjar: {
    name: 'Star Jar',
    icon: '🌟',
    summary:
      'At the end of the day, focus on what went right so you feel good before bed. Each good moment of the day is a star you catch in a jar before bed.',
    short: 'Short: TBD (placeholder: catch 1 star)',
    long: 'Long: TBD (placeholder: catch 3 stars)',
    why: why('Focus on what went right so you feel good before bed.'),
  },
};

// The 10 level-up reward ideas, text from the spec. Only the 'tool' type does anything yet
// (it unlocks a Toolbox tool); the rest show the spec text plus a placeholder note.
export const rewards: Skin['rewards'] = {
  tool: {
    icon: '✉️',
    title: 'Mystery tool envelope',
    description:
      'A sealed envelope with a tool, fuel or metaphor from the Inner OS Toolbox. Something new you can use, not just decoration.',
  },
  ability: {
    icon: '🌀',
    title: 'New ability',
    description:
      'A level-up adds a layer to a step you already do, like meditate going from neutral to let the movie play to a VR scene, or the wand learning a new charge song.',
  },
  quest: {
    icon: '🗺️',
    title: 'Side quest card (real life)',
    description:
      'A one-off quest out in the world, like thrift one 1998 piece for your persona, dress as your persona for a day, or find and photograph something on a theme.',
  },
  portal: {
    icon: '🚪',
    title: 'Portal pages',
    description: "Each level reveals the next scene of the novel's portal story, so you become the main character of the book.",
  },
  mail: {
    icon: '📮',
    title: 'Monchii Mail drop (real life)',
    description: 'A real envelope comes in the mail, like a postcard, sticker, mini spell card or the next story clue.',
  },
  sendSpell: {
    icon: '💌',
    title: 'Send a spell (real life)',
    description: 'You get to send a Monchii Mail appreciation card to someone you pick.',
  },
  jackpot: {
    icon: '🎰',
    title: 'Joules jackpot',
    description: "On level-up day the wand's 2x becomes 3x, or you get bonus joules to spend on a tool.",
  },
  persona: {
    icon: '🎭',
    title: 'Persona chapter',
    description: 'Unlocks the next 1998 persona (witch, trainer, cyber girl) with her own hype anthem and notification sound.',
  },
  song: {
    icon: '🎵',
    title: 'A song or rampage made for you',
    description: "Unlock one of Katja's songs or a custom rampage audio about your own subjects.",
  },
  guild: {
    icon: '🏰',
    title: 'Guild door (real life, community)',
    description: 'Opens the level up guild, like a monthly trial with others, a live group call or a 1 on 1 check-in.',
  },
};

const tool = (n: number, icon: string) => ({
  name: `Tool ${n} (${PH})`,
  description: `${PH}: a tool from Katja's Inner OS Toolbox goes here (TBD).`,
  icon,
});

export const tools: Skin['tools'] = {
  tool1: tool(1, '🔮'),
  tool2: tool(2, '🕯️'),
  tool3: tool(3, '🧭'),
  tool4: tool(4, '📖'),
  tool5: tool(5, '🗝️'),
  tool6: tool(6, '🌙'),
  tool7: tool(7, '🧿'),
  tool8: tool(8, '🦋'),
};
