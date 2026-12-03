import { describe, expect, it } from 'vitest';
import {
  SPELL_SWAP_COUNT,
  TOOL_IDS,
  confirmGoal,
  createInitialState,
  daySeed,
  dayTools,
  endDay,
  markStepDone,
  pickSuggestion,
  planSpellDay,
  refreshSpellSuggestion,
  rollover,
  spellSwapOptions,
  swapSpellTool,
  toolsForProblem,
  undoStep,
} from './index';

const fresh = (day = '2026-12-03') => createInitialState(day);
const withGoal = (day = '2026-12-03') => refreshSpellSuggestion(confirmGoal(fresh(day), 'overwhelm'));

describe('Spell of the Day suggestion', () => {
  it('starts the day with exactly one unlocked suggested tool', () => {
    const s = fresh();
    expect(s.day.spellToolIds).toHaveLength(1);
    const id = s.day.spellToolIds[0];
    expect(s.tools[id].unlocked).toBe(true);
    expect(dayTools(s)).toContain(id);
  });
  it('is stable for the same day, even if you plan again', () => {
    const a = fresh().day.spellToolIds[0];
    const b = planSpellDay(fresh()).day.spellToolIds[0];
    expect(b).toBe(a);
    expect(daySeed('2026-12-03')).toBe(daySeed('2026-12-03'));
  });
  it('prefers a tool that matches the chosen problem when there is one', () => {
    const s = withGoal();
    const id = s.day.spellToolIds[0];
    expect(toolsForProblem('overwhelm')).toContain(id);
  });
  it('picks a new tool on a new day, and skips yesterday when it can', () => {
    const first = withGoal('2026-12-03').day.spellToolIds[0];
    const next = rollover(withGoal('2026-12-03'), '2026-12-04');
    expect(next.day.spellToolIds).toHaveLength(1);
    // With many matching tools, the new day should not reuse yesterday's pick.
    expect(next.day.spellToolIds[0]).not.toBe(first);
    expect(toolsForProblem('overwhelm')).toContain(next.day.spellToolIds[0]);
  });
  it('swap list is about 5 alternatives, current tool left out, matching ones first', () => {
    const s = withGoal();
    const current = s.day.spellToolIds[0];
    const opts = spellSwapOptions(s);
    expect(opts).toHaveLength(SPELL_SWAP_COUNT);
    expect(opts).not.toContain(current);
    expect(opts.every((id) => s.tools[id].unlocked)).toBe(true);
    const match = toolsForProblem('overwhelm').filter((id) => id !== current);
    const leading = opts.filter((id) => match.includes(id));
    expect(opts.slice(0, leading.length)).toEqual(match.slice(0, leading.length));
  });
  it('swapping replaces the suggestion for today and a second plan does not undo it', () => {
    const s = withGoal();
    const current = s.day.spellToolIds[0];
    const next = spellSwapOptions(s)[0];
    const swapped = swapSpellTool(s, next);
    expect(swapped.day.spellToolIds).toEqual([next]);
    expect(planSpellDay(swapped).day.spellToolIds).toEqual([next]);
    expect(swapSpellTool(s, current)).toBe(s); // not on the list (it is the current one)
    expect(swapSpellTool(s, 'nope').day.spellToolIds).toEqual([current]);
    expect(swapSpellTool(endDay(s), next).day.spellToolIds).toEqual([current]);
  });
  it('undoing the step keeps today\'s pick, and a finished day is left alone', () => {
    const s = markStepDone(withGoal(), 'spell');
    expect(s.day.steps.spell.status).toBe('done');
    const pick = s.day.spellToolIds[0];
    const other = spellSwapOptions(s)[0];
    expect(swapSpellTool(s, other).day.spellToolIds).toEqual([pick]);
    const undone = undoStep(s, 'spell');
    expect(undone.day.spellToolIds).toEqual([pick]);
    expect(planSpellDay(s).day.spellToolIds).toEqual([pick]); // done, no re-pick
  });
  it('a day with no unlocked tools has no suggestion', () => {
    const s = fresh();
    const locked = { ...s, tools: Object.fromEntries(TOOL_IDS.map((id) => [id, { ...s.tools[id], unlocked: false }])), day: { ...s.day, spellToolIds: [] } };
    expect(pickSuggestion(locked)).toBeNull();
    expect(planSpellDay(locked).day.spellToolIds).toEqual([]);
    expect(spellSwapOptions(locked)).toEqual([]);
  });
});
