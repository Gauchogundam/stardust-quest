// Mirror persona: a small character creator (name, abilities, look) plus the problem the player wants to
// rewrite and the opposite feeling they pick as their goal. UI-free; text lives here as data so tests can check it.

/** PLACEHOLDER list: abilities to choose from (Katja to replace). */
export const ABILITIES: { id: string; icon: string; name: string }[] = [
  { id: 'calm', icon: '🌬️', name: 'Calm breath' },
  { id: 'spark', icon: '⚡', name: 'Bright spark' },
  { id: 'focus', icon: '🎯', name: 'Steady focus' },
  { id: 'heart', icon: '💗', name: 'Big heart' },
  { id: 'brave', icon: '🦶', name: 'Brave step' },
  { id: 'play', icon: '🎈', name: 'Playful mind' },
  { id: 'rest', icon: '🌙', name: 'Deep rest' },
  { id: 'sight', icon: '🔭', name: 'Clear sight' },
];
export const MAX_ABILITIES = 3;
export const NAME_MAX = 20;

/** Simple non-AI look pieces: an emoji face, a colour and a small accessory badge. */
export const LOOK_FACES = ['🧙‍♀️', '🧚', '🦊', '🐱', '🦉', '🦋', '🐉', '🌟'];
export const LOOK_COLORS = ['#8e6bd6', '#e07aa8', '#f0b84a', '#4fb8a8', '#5a8fe0', '#e0705a'];
export const LOOK_ACCESSORIES = ['✨', '🌸', '🔮', '👑', '🪄', '🌙', ''];

/**
 * PLACEHOLDER list for Katja to replace. The first four problems and their Topic names (Procrastination,
 * Mental Blocks, Overwhelm, Bottom of pit) and "Feel good" come from the Topic column of her Notion Toolbox;
 * every wording below, and every opposite, is a placeholder.
 */
export interface Problem {
  id: string;
  /** PLACEHOLDER: 1 or 2 word title shown big on the card */
  title: string;
  /** PLACEHOLDER: 1 or 2 word title of the opposite, saved as the goal feeling */
  oppositeTitle: string;
  label: string;
  /** the opposite, shown on the back of the card */
  opposite: string;
  /** one short line under the opposite */
  line: string;
}
export const PROBLEMS: Problem[] = [
  { id: 'procrastination', title: 'Delay', oppositeTitle: 'Momentum', label: 'Putting things off', opposite: 'Easy momentum', line: 'Starting feels light, and one small thing leads to the next.' },
  { id: 'blocks', title: 'Blocked', oppositeTitle: 'Flow', label: 'Feeling blocked', opposite: 'Flow', line: 'Ideas and energy move through you without a fight.' },
  { id: 'overwhelm', title: 'Overwhelm', oppositeTitle: 'Calm', label: 'Overwhelm', opposite: 'Calm, one thing at a time', line: 'There is room to breathe, and the next step is clear.' },
  { id: 'pit', title: 'Low', oppositeTitle: 'Lift', label: 'Bottom of the pit', opposite: 'Lifting up', line: 'Each small good moment lifts you a little higher.' },
  { id: 'worry', title: 'Worry', oppositeTitle: 'Trust', label: 'Worrying', opposite: 'Trust', line: 'You feel sure it is working out for you.' },
  { id: 'fear', title: 'Fear', oppositeTitle: 'Power', label: 'Fear', opposite: 'Feeling powerful', line: 'You know your thoughts and focus are yours to steer.' },
  { id: 'unworthy', title: 'Unworthy', oppositeTitle: 'Worthy', label: 'Not feeling worthy', opposite: 'Feeling worthy', line: 'You belong here, just as you are.' },
  { id: 'resistance', title: 'Resistance', oppositeTitle: 'Allowing', label: 'I want it, but I can’t', opposite: 'Allowing', line: 'You let good things in and stop holding the door shut.' },
  { id: 'impatience', title: 'Impatience', oppositeTitle: 'Patience', label: 'Nothing is changing', opposite: 'Patience and trust', line: 'You enjoy the journey while the good stuff builds.' },
  { id: 'bad', title: 'Heavy', oppositeTitle: 'Light', label: 'Feeling bad, not sure why', opposite: 'Feeling good for no reason', line: 'Good feelings show up first, before anything has to change.' },
];

export interface PersonaLook {
  face: string;
  color: string;
  accessory: string;
}

import type { PersonaDetails } from './personaDetails';
import { emptyDetails } from './personaDetails';

export interface PersonaState extends PersonaDetails {
  name: string;
  abilities: string[];
  look: PersonaLook;
  /** the problem they picked ('' = not yet) */
  problemId: string;
  /** the short title of the opposite they said yes to: their goal feeling (e.g. "Calm") */
  goalFeeling: string;
  /** the longer wording of that opposite (e.g. "Calm, one thing at a time") */
  goalLong: string;
  /** walkthrough finished at least once */
  complete: boolean;
}

export const emptyPersona = (): PersonaState => ({
  ...emptyDetails(),
  name: '',
  abilities: [],
  look: { face: LOOK_FACES[0], color: LOOK_COLORS[0], accessory: LOOK_ACCESSORIES[0] },
  problemId: '',
  goalFeeling: '',
  goalLong: '',
  complete: false,
});

export const problemById = (id: string): Problem | undefined => PROBLEMS.find((p) => p.id === id);

type HasPersona = { persona: PersonaState };

export function setPersonaName<S extends HasPersona>(s: S, name: string): S {
  return { ...s, persona: { ...s.persona, name: name.slice(0, NAME_MAX) } };
}

/** Toggle an ability on or off; the (MAX_ABILITIES + 1)th pick is ignored. */
export function toggleAbility<S extends HasPersona>(s: S, id: string): S {
  if (!ABILITIES.some((a) => a.id === id)) return s;
  const has = s.persona.abilities.includes(id);
  if (!has && s.persona.abilities.length >= MAX_ABILITIES) return s;
  const abilities = has ? s.persona.abilities.filter((a) => a !== id) : [...s.persona.abilities, id];
  return { ...s, persona: { ...s.persona, abilities } };
}

export function setPersonaLook<S extends HasPersona>(s: S, patch: Partial<PersonaLook>): S {
  return { ...s, persona: { ...s.persona, look: { ...s.persona.look, ...patch } } };
}

/** "Yes, that's it": save the problem and its opposite as the goal feeling. */
export function confirmGoal<S extends HasPersona>(s: S, problemId: string): S {
  const p = problemById(problemId);
  if (!p) return s;
  return { ...s, persona: { ...s.persona, problemId: p.id, goalFeeling: p.oppositeTitle, goalLong: p.opposite } };
}

export function completePersona<S extends HasPersona>(s: S): S {
  const ok = s.persona.name.trim().length > 0 && s.persona.abilities.length > 0 && !!s.persona.goalFeeling;
  return ok ? { ...s, persona: { ...s.persona, name: s.persona.name.trim(), complete: true } } : s;
}

/** Can the walkthrough move on from this step (0 name, 1 abilities, 2 look, 3 problem)? */
export function personaStepReady(p: PersonaState, step: number): boolean {
  if (step === 0) return p.name.trim().length > 0;
  if (step === 1) return p.abilities.length > 0;
  if (step === 3) return !!p.goalFeeling;
  return true;
}
