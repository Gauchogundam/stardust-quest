import type { StepId, ThemeMode, Version } from './types';
import { TOOLS } from './toolbox';

// Every number below is a PLACEHOLDER unless the spec states it.
// The spec leaves almost all of them as TBD; change them here in one place.

/** Spec: a full 15 minutes of meditation fills the stardust bar all the way. */
export const STARDUST_MAX = 100;
export const MEDITATE_FULL_SECONDS = 15 * 60; // spec
export const STARDUST_PER_SECOND = STARDUST_MAX / MEDITATE_FULL_SECONDS; // spec: 15 min = full bar

/** Spec: wand charged => 2x on everything earned that day. */
export const WAND_MULTIPLIER = 2;

export interface StepRule {
  /** stardust spent to begin the step (TBD in spec -> placeholder) */
  cost: number;
  /** base joules when finished, per version (TBD -> placeholder) */
  joules: Record<Version, number>;
  /** what "finished" means per version. Unit depends on the step, see comments */
  target: Record<Version, number>;
}

/**
 * Versions of every step, in order. A version unlocks when the player reaches `unlockLevel`;
 * earlier versions always stay selectable. Levels are PLACEHOLDERS (spec: other variations get added later).
 */
export const VERSIONS: { id: Version; unlockLevel: number }[] = [
  { id: 'short', unlockLevel: 1 },
  { id: 'long', unlockLevel: 1 },
  { id: 'v3', unlockLevel: 2 },
  { id: 'v4', unlockLevel: 4 },
];

const ver = (short: number, long: number, v3: number, v4: number): Record<Version, number> => ({ short, long, v3, v4 });

export const STEP_RULES: Record<StepId, StepRule> = {
  // target = seconds. Long = 15 min (spec); the other lengths are placeholders.
  meditate: { cost: 0, joules: ver(5, 10, 15, 20), target: ver(5 * 60, 15 * 60, 20 * 60, 25 * 60) },
  // target = wand charge seconds (placeholder: how a wand fills is TBD)
  momentum: { cost: 0, joules: ver(5, 10, 15, 20), target: ver(3 * 60, 10 * 60, 15 * 60, 20 * 60) },
  // target = number of items ticked (1 = water only, 2 = water + food)
  elixir: { cost: 0, joules: ver(5, 10, 15, 20), target: ver(1, 2, 2, 2) },
  // target = number of moves ticked (placeholder routine, max MOVEMENT_MOVE_COUNT)
  movement: { cost: 0, joules: ver(5, 10, 15, 20), target: ver(3, 5, 5, 5) },
  // target = number of fields filled in (1 = feeling, 2 = feeling + outfit)
  transformation: { cost: 0, joules: ver(5, 10, 15, 20), target: ver(1, 2, 2, 2) },
  // target = number of tools chosen (max SPELL_MAX_TOOLS)
  spell: { cost: 0, joules: ver(5, 10, 15, 20), target: ver(1, 1, 2, 3) },
  // target = stars caught today. Costs nothing: it is the bedtime step.
  starjar: { cost: 0, joules: ver(5, 10, 15, 20), target: ver(1, 3, 5, 7) },
};

export const MOVEMENT_MOVE_COUNT = 5;

/** Pinned toolbox tools (spec: do they cost stardust / earn joules? TBD -> both, placeholder). */
export const TOOL_COST = 0; // feedback round 3: nothing costs stardust (earning and tracking stay)
export const TOOL_JOULES = 3;

/** Placeholder level curve: joules needed to go from `level` to `level + 1`. */
export function joulesForLevel(level: number): number {
  return 50 + 25 * (level - 1);
}

/** Toolbox tools come from Katja's Inner OS Toolbox (see toolbox.ts). Most are open at the start; the last 4 are unlocked by 'tool' rewards (placeholder). */
export const TOOL_IDS = TOOLS.map((t) => t.id);
export const STARTING_UNLOCKED_TOOLS = TOOL_IDS.length - 4;

/** How many recent reward types to avoid repeating when there are other choices. */
export const REWARD_VARIETY_WINDOW = 5;


/** Round 3: nothing costs stardust yet. Stardust is still earned and tracked for later use. */
export const STARDUST_COSTS_ENABLED = false;

/** Spell of the Day: how many tools can be chosen (placeholder). */
export const SPELL_MAX_TOOLS = 3;

/** Star Jar notes can be long (multiline). */
export const STAR_NOTE_MAX = 1000;

/** Day look runs from DAY_STARTS_HOUR up to (not including) NIGHT_STARTS_HOUR, local time (placeholder hours). */
export const DAY_STARTS_HOUR = 6;
export const NIGHT_STARTS_HOUR = 18;
export const THEME_MODES: ThemeMode[] = ['day', 'night'];
