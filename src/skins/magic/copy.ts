import { TOOLS } from '../../core/toolbox';
import type { Skin } from '../types';
import sampleCopy from '../../data/sampleCopy.json';
import type { StepId } from '../../core/types';

const NAMES: Record<StepId, { name: string; icon: string }> = {
  meditate: { name: 'Meditate', icon: '🧘' },
  momentum: { name: 'Momentum', icon: '🪄' },
  elixir: { name: 'Elixir', icon: '🧪' },
  movement: { name: 'Movement', icon: '🤸' },
  transformation: { name: 'Transformation Spell', icon: '👗' },
  spell: { name: 'Spell of the Day', icon: '📜' },
  starjar: { name: 'Star Jar', icon: '🌟' },
};

export const steps: Skin['steps'] = Object.fromEntries(
  (Object.keys(NAMES) as StepId[]).map((id) => [id, { ...NAMES[id], ...(sampleCopy.steps as Skin['steps'])[id] }]),
) as Skin['steps'];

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

// Tool names, wording and icons come from Katja's Inner OS Toolbox (core/toolbox.ts).
export const tools: Skin['tools'] = Object.fromEntries(
  TOOLS.map((tl) => [
    tl.id,
    {
      name: tl.name,
      description: tl.text === tl.name ? `From your Inner OS Toolbox (${tl.kind})` : tl.text,
      howTo: tl.about,
      icon: tl.icon,
    },
  ]),
);
