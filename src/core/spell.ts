// Spell of the Day: one suggested tool, stable for the day, with a short swap list.
// Prefers tools that match the chosen problem/goal. UI-free.
import type { GameState } from './types';
import { TOOL_IDS } from './rules';
import { TOOLS, splitByProblem } from './toolbox';

/** How many other tools you can pick from when you swap the suggestion. */
export const SPELL_SWAP_COUNT = 5;

/** A small numeric seed from the day key, so the same day always suggests the same first tool. */
export function daySeed(dayKey: string): number {
  let h = 0;
  for (let i = 0; i < dayKey.length; i++) h = (Math.imul(h, 31) + dayKey.charCodeAt(i)) >>> 0;
  return h;
}

/** Unlocked tools, matching the chosen problem first, then the rest. */
export function unlockedByProblem(s: GameState, exclude?: string): { matching: string[]; other: string[] } {
  const unlocked = TOOL_IDS.filter((id) => s.tools[id]?.unlocked && id !== exclude);
  const split = splitByProblem(unlocked.map((id) => ({ id })), s.persona.problemId || null);
  return { matching: split.matching.map((x) => x.id), other: split.other.map((x) => x.id) };
}

/** Pick today's suggested tool. Matching tools first; skips `exclude` (yesterday's pick) when it can. */
/**
 * Story leaning: the last story choice's quest tags (problem ids or tool ids). They last until the next choice.
 * Today's pick sticks once made, so a new lean shows from the next day's suggestion.
 */
export function leanedTools(s: GameState, exclude?: string): string[] {
  const tags = s.story?.lean ?? [];
  if (!tags.length) return [];
  return TOOL_IDS.filter((id) => s.tools[id]?.unlocked && id !== exclude && (tags.includes(id) || (TOOLS.find((t) => t.id === id)?.problems ?? []).some((p) => tags.includes(p))));
}

export function pickSuggestion(s: GameState, exclude?: string): string | null {
  const leaned = leanedTools(s, exclude);
  if (leaned.length) return leaned[daySeed(s.day.dayKey) % leaned.length];
  const { matching, other } = unlockedByProblem(s, exclude);
  const preferred = matching.length ? matching : other;
  const fallback = unlockedByProblem(s).matching.concat(unlockedByProblem(s).other);
  const pool = preferred.length ? preferred : fallback;
  if (!pool.length) return null;
  return pool[daySeed(s.day.dayKey) % pool.length];
}

/** About 5 alternatives, matching the goal first, never the current suggestion, never locked. */
export function spellSwapOptions(s: GameState, count = SPELL_SWAP_COUNT): string[] {
  const current = s.day.spellToolIds[0];
  const { matching, other } = unlockedByProblem(s, current);
  return [...matching, ...other].slice(0, count);
}

/**
 * After they pick (or change) a goal feeling, switch the suggestion to a matching tool
 * if today's pick does not already match and the step is still open.
 */
export function refreshSpellSuggestion(s: GameState): GameState {
  if (s.day.steps.spell.status === 'done' || s.day.ended) return s;
  const current = s.day.spellToolIds[0];
  const { matching } = unlockedByProblem(s);
  if (current && matching.length && !matching.includes(current)) {
    const next = pickSuggestion(s);
    return next ? { ...s, day: { ...s.day, spellToolIds: [next] } } : s;
  }
  if (!current) {
    const next = pickSuggestion(s);
    return next ? { ...s, day: { ...s.day, spellToolIds: [next] } } : s;
  }
  return s;
}
