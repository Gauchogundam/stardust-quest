import type { StepId, Version } from './types';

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

export const STEP_RULES: Record<StepId, StepRule> = {
  // target = seconds. Long = 15 min (spec). Short = placeholder 5 min.
  meditate: { cost: 0, joules: { short: 5, long: 10 }, target: { short: 5 * 60, long: 15 * 60 } },
  // target = wand charge seconds (placeholder: how a wand fills is TBD)
  momentum: { cost: 10, joules: { short: 5, long: 10 }, target: { short: 3 * 60, long: 10 * 60 } },
  // target = number of items ticked (short: water; long: water + food)
  elixir: { cost: 5, joules: { short: 5, long: 10 }, target: { short: 1, long: 2 } },
  // target = number of moves ticked (placeholder routine)
  movement: { cost: 10, joules: { short: 5, long: 10 }, target: { short: 3, long: 5 } },
  // target = number of fields filled in
  transformation: { cost: 5, joules: { short: 5, long: 10 }, target: { short: 1, long: 2 } },
  // target = a tool chosen
  spell: { cost: 5, joules: { short: 5, long: 10 }, target: { short: 1, long: 1 } },
  // target = stars caught today. Costs nothing: it is the bedtime step.
  starjar: { cost: 0, joules: { short: 5, long: 10 }, target: { short: 1, long: 3 } },
};

export const MOVEMENT_MOVE_COUNT = 5;

/** Pinned toolbox tools (spec: do they cost stardust / earn joules? TBD -> both, placeholder). */
export const TOOL_COST = 2;
export const TOOL_JOULES = 3;

/** Placeholder level curve: joules needed to go from `level` to `level + 1`. */
export function joulesForLevel(level: number): number {
  return 50 + 25 * (level - 1);
}

/** Placeholder: 5 tools open at the start, 3 are unlocked by 'tool' rewards. */
export const TOOL_IDS = ['tool1', 'tool2', 'tool3', 'tool4', 'tool5', 'tool6', 'tool7', 'tool8'];
export const STARTING_UNLOCKED_TOOLS = 5;

/** How many recent reward types to avoid repeating when there are other choices. */
export const REWARD_VARIETY_WINDOW = 5;

