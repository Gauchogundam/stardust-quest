import { TOOLS } from '../../core/toolbox';
import type { Skin } from '../types';

const PH = 'PLACEHOLDER';

// Spec wording is kept as written for the descriptions. Everything marked PLACEHOLDER / TBD is a
// stand-in for Katja's own writing (the 'More' explanations, version texts, how-to texts).
const more = (step: string) => ({
  science: `${PH} (${step}): physical science explanation goes here. TBD: Katja writes this, with credible sources.`,
  energetic: `${PH} (${step}): energetic explanation goes here. TBD: Katja writes this.`,
});

const versions = (short: string, long: string, v3: string, v4: string) => ({
  short: `Short version: ${short}`,
  long: `Long version: ${long}`,
  v3: `Version 3 (${PH}): ${v3}`,
  v4: `Version 4 (${PH}): ${v4}`,
});

export const steps: Skin['steps'] = {
  meditate: {
    name: 'Meditate',
    icon: '🧘',
    summary: 'Meditate and gather stardust to you.',
    versions: versions('TBD (placeholder: 5 minutes)', '15 minutes', '20 minutes', '25 minutes'),
    more: more('Meditate'),
  },
  momentum: {
    name: 'Momentum',
    icon: '🪄',
    summary: 'Charge your magic wand with music. Music helps build positive momentum.',
    versions: versions('TBD (placeholder: charge for 3 minutes)', 'TBD (placeholder: charge for 10 minutes)', 'charge for 15 minutes', 'charge for 20 minutes'),
    more: more('Momentum'),
  },
  elixir: {
    name: 'Elixir',
    icon: '🧪',
    summary: 'Refill your magic and feel your body. Drinking water, eating healthy. Your water bottle is your mana potion.',
    versions: versions('TBD (placeholder: just the water)', 'TBD (placeholder: water and food)', 'water and food, more joules', 'water and food, even more joules'),
    more: more('Elixir'),
  },
  movement: {
    name: 'Movement',
    icon: '🤸',
    summary: 'A stretching routine (TBD, Katja will come back to it).',
    versions: versions('TBD (placeholder: 3 moves)', 'TBD (placeholder: 5 moves)', '5 moves, more joules', '5 moves, even more joules'),
    more: more('Movement'),
    moves: [`Move 1 (${PH})`, `Move 2 (${PH})`, `Move 3 (${PH})`, `Move 4 (${PH})`, `Move 5 (${PH})`],
  },
  transformation: {
    name: 'Transformation Spell',
    icon: '👗',
    summary: 'Dress for what you want to feel and who you want to be.',
    versions: versions('Your checklist (placeholder: same list for every version)', 'Your checklist (placeholder: same list for every version)', 'Your checklist, more joules', 'Your checklist, even more joules'),
    more: more('Transformation Spell'),
  },
  spell: {
    name: 'Spell of the Day',
    icon: '📜',
    summary: 'Pick one tool or spell from the tool list, and it becomes your task for the day.',
    versions: versions('One suggested tool (you can swap it)', 'One suggested tool (you can swap it)', 'One suggested tool, more joules', 'One suggested tool, even more joules'),
    more: more('Spell of the Day'),
  },
  starjar: {
    name: 'Star Jar',
    icon: '🌟',
    summary:
      'At the end of the day, focus on what went right so you feel good before bed. Each good moment of the day is a star you catch in a jar before bed.',
    versions: versions('TBD (placeholder: catch 1 star)', 'TBD (placeholder: catch 3 stars)', 'catch 5 stars', 'catch 7 stars'),
    more: more('Star Jar'),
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

// Tool names, wording and icons come from Katja's Inner OS Toolbox (core/toolbox.ts). The how-to steps are placeholders.
export const tools: Skin['tools'] = Object.fromEntries(
  TOOLS.map((tl) => [
    tl.id,
    {
      name: tl.name,
      description: tl.text === tl.name ? `From your Inner OS Toolbox (${tl.kind})` : tl.text,
      howTo: `${tl.text}\n\n${PH}: how-to steps for this tool are TBD (Katja writes them).`,
      icon: tl.icon,
    },
  ]),
);
