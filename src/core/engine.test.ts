import { describe, expect, it } from 'vitest';
import {
  addStar, addTimedProgress, canComplete, canStart, toggleSpellTool, addToToday, dayTools, isVersionUnlocked, completeStep, completeTool, createInitialState,
  createSection, dayJoules, deleteSection, endDay, moveTool, openChest, openEnvelope, pickRewardType, pinTool,
  rollover, selectVersion, setStepData, startStep, starTool, wandCharged, updateSettings, renameSection, stepsDone,
} from './engine';
import { REWARD_TYPES, STEP_IDS } from './types';
import { mirrorKey } from './mirror';
import { STARTING_UNLOCKED_TOOLS, STEP_RULES, TOOL_COST, joulesForLevel, TOOL_IDS, STAR_NOTE_MAX, VERSIONS, DAY_STARTS_HOUR, NIGHT_STARTS_HOUR } from './rules';
import { MUSIC_TRACKS, trackById, creditLine } from './music';
import { canMarkDone, canUndoStep, canUndoTool, markStepDone, stepTarget, undoStep, undoTool } from './engine';
import { existsSync, statSync } from 'node:fs';
import { resolveThemeMode } from './theme';
import { wearPiece } from './wardrobe';

const fresh = () => createInitialState('2026-12-01');
const seq = (...vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};

function meditateFull(s = fresh()) {
  s = selectVersion(s, 'meditate', 'long');
  s = startStep(s, 'meditate');
  return addTimedProgress(s, 'meditate', 15 * 60);
}

const LOCKED_TOOL = TOOL_IDS[TOOL_IDS.length - 1];
/** Today's list now also includes the Spell of the Day suggestion, in TOOL_IDS order. */
const listed = (s: ReturnType<typeof fresh>, ...ids: string[]) => {
  const set = new Set([...ids, ...s.day.spellToolIds]);
  return TOOL_IDS.filter((id) => set.has(id));
};

/** An unlocked tool that is not today's Spell suggestion, so finishing it does not auto-complete the Spell step. */
const extraTool = (s: ReturnType<typeof fresh>) => TOOL_IDS.find((id) => id !== LOCKED_TOOL && !s.day.spellToolIds.includes(id))!;


describe('meditate / stardust', () => {
  it('15 minutes fills the bar completely and finishes the step', () => {
    const s = meditateFull();
    expect(s.day.stardust).toBeCloseTo(100);
    expect(s.day.steps.meditate.status).toBe('done');
  });
  it('partial meditation gives a partial bar and does not finish', () => {
    let s = startStep(selectVersion(fresh(), 'meditate', 'long'), 'meditate');
    s = addTimedProgress(s, 'meditate', 5 * 60);
    expect(s.day.stardust).toBeCloseTo(100 / 3);
    expect(s.day.steps.meditate.status).toBe('started');
  });
  it('short version (placeholder 5 min) finishes at 5 minutes', () => {
    let s = startStep(fresh(), 'meditate');
    s = addTimedProgress(s, 'meditate', 5 * 60);
    expect(s.day.steps.meditate.status).toBe('done');
  });
  it('never exceeds the max and ignores progress before starting', () => {
    expect(addTimedProgress(fresh(), 'meditate', 100).day.stardust).toBe(0);
    const s = addTimedProgress(meditateFull(), 'meditate', 9999);
    expect(s.day.stardust).toBeLessThanOrEqual(100.0001);
  });
  it('version can change after beginning: back to Begin, progress reset, stardust kept', () => {
    let s = startStep(fresh(), 'meditate');
    s = addTimedProgress(s, 'meditate', 60);
    const earned = s.day.stardust;
    s = selectVersion(s, 'meditate', 'long');
    const m = s.day.steps.meditate;
    expect(m.version).toBe('long');
    expect(m.status).toBe('idle');
    expect(m.progress).toBe(0);
    expect(s.day.stardust).toBeCloseTo(earned);
    expect(startStep(s, 'meditate').day.steps.meditate.status).toBe('started');
  });
  it('a finished step stays locked to its version', () => {
    const s = meditateFull();
    expect(selectVersion(s, 'meditate', 'short').day.steps.meditate.version).toBe('long');
  });
  it('switching keeps what was ticked or typed', () => {
    let s = startStep(fresh(), 'elixir');
    s = setStepData(s, 'elixir', 'water', true);
    s = selectVersion(s, 'elixir', 'long');
    expect(s.day.steps.elixir.data.water).toBe(true);
    expect(s.day.steps.elixir.status).toBe('idle');
  });
});

describe('no stardust costs (round 3)', () => {
  it('every step starts with zero stardust, nothing is spent', () => {
    for (const id of STEP_IDS) {
      expect(STEP_RULES[id].cost).toBe(0);
      expect(canStart(fresh(), id)).toBe(true);
      const s = startStep(fresh(), id);
      expect(s.day.steps[id].status).toBe('started');
      expect(s.day.stardust).toBe(0);
      expect(s.lifetime.stardustSpent).toBe(0);
    }
  });
  it('every version of every step can be started (level-gated ones once unlocked)', () => {
    for (const id of STEP_IDS) for (const v of VERSIONS) {
      let s = { ...fresh(), level: v.unlockLevel };
      s = selectVersion(s, id, v.id);
      expect(startStep(s, id).day.steps[id].status).toBe('started');
    }
  });
  it('stardust is still earned and tracked', () => {
    const s = meditateFull();
    expect(s.day.stardust).toBeCloseTo(100);
    expect(s.lifetime.stardustEarned).toBeCloseTo(100);
    expect(startStep(s, 'momentum').day.stardust).toBeCloseTo(100); // starting spends nothing
  });
  it('extra tools cost nothing either', () => {
    expect(TOOL_COST).toBe(0);
    const a = fresh();
    const id = extraTool(a);
    const s = completeTool(addToToday(a, id, true), id);
    expect(s.day.toolsDone).toEqual([id]);
    expect(s.day.stardust).toBe(0);
    expect(s.day.steps.spell.status).toBe('idle');
  });
});

describe('mark as done (did it outside the app)', () => {
  it('works from idle with no timer, for every step, and gives the same joules as finishing in the app', () => {
    for (const id of STEP_IDS) {
      const s = markStepDone(fresh(), id);
      expect(s.day.steps[id].status).toBe('done');
      expect(dayJoules(s).base).toBe(5);
      expect(canMarkDone(s, id)).toBe(false);
    }
  });
  it('same credit as the timer: Meditate fills progress and the stardust bar; Momentum charges the wand (2x)', () => {
    const m = markStepDone(fresh(), 'meditate');
    expect(m.day.steps.meditate.progress).toBe(stepTarget(m, 'meditate'));
    const timed = addTimedProgress(startStep(fresh(), 'meditate'), 'meditate', 5 * 60);
    expect(m.day.stardust).toBeCloseTo(timed.day.stardust);
    expect(m.lifetime.stardustEarned).toBeCloseTo(timed.lifetime.stardustEarned);
    const w = markStepDone(fresh(), 'momentum');
    expect(wandCharged(w)).toBe(true);
    expect(dayJoules(markStepDone(w, 'elixir'))).toEqual({ base: 10, multiplier: 2, total: 20 });
  });
  it('works mid-timer, keeps the chosen version, and is a no-op when done or after the day ended', () => {
    let s = selectVersion(fresh(), 'meditate', 'long');
    s = addTimedProgress(startStep(s, 'meditate'), 'meditate', 120);
    s = markStepDone(s, 'meditate');
    expect(s.day.steps.meditate).toMatchObject({ status: 'done', version: 'long', progress: 15 * 60 });
    expect(dayJoules(s).base).toBe(10);
    expect(markStepDone(s, 'meditate')).toBe(s);
    expect(markStepDone(endDay(fresh()), 'elixir').day.steps.elixir.status).toBe('idle');
  });
  it('a done step shows up as done for the reminder sync', () => {
    expect(stepsDone(markStepDone(fresh(), 'spell'))).toBe(1);
  });
});


describe('undo a done step or tool', () => {
  it('fully reverses a short Meditate so a Long redo does not double-count stardust or joules', () => {
    const short = markStepDone(fresh(), 'meditate');
    expect(short.day.steps.meditate.version).toBe('short');
    expect(canUndoStep(short, 'meditate')).toBe(true);
    const undone = undoStep(short, 'meditate');
    expect(undone.day.steps.meditate).toMatchObject({ status: 'idle', progress: 0, version: 'short' });
    expect(undone.day.stardust).toBeCloseTo(0);
    expect(undone.lifetime.stardustEarned).toBeCloseTo(0);
    expect(dayJoules(undone).base).toBe(0);
    expect(stepsDone(undone)).toBe(0);
    expect(canUndoStep(undone, 'meditate')).toBe(false);
    let again = selectVersion(undone, 'meditate', 'long');
    again = markStepDone(again, 'meditate');
    expect(again.day.steps.meditate.version).toBe('long');
    expect(again.day.stardust).toBeCloseTo(100);
    expect(again.lifetime.stardustEarned).toBeCloseTo(100);
    expect(dayJoules(again)).toEqual({ base: 10, multiplier: 1, total: 10 });
  });
  it('undoes a wand charge and does not double joules after a redo', () => {
    let s = markStepDone(fresh(), 'elixir');
    s = markStepDone(s, 'momentum');
    expect(dayJoules(s)).toEqual({ base: 10, multiplier: 2, total: 20 });
    s = undoStep(s, 'momentum');
    expect(wandCharged(s)).toBe(false);
    expect(s.day.steps.momentum.status).toBe('idle');
    expect(dayJoules(s)).toEqual({ base: 5, multiplier: 1, total: 5 });
    s = markStepDone(s, 'momentum');
    expect(dayJoules(s)).toEqual({ base: 10, multiplier: 2, total: 20 });
  });
  it('keeps ticks and notes, lets her switch version, and is a no-op after End my day or when not done', () => {
    let s = startStep(fresh(), 'elixir');
    s = setStepData(s, 'elixir', 'water', true);
    s = completeStep(s, 'elixir');
    s = undoStep(s, 'elixir');
    expect(s.day.steps.elixir.data.water).toBe(true);
    s = selectVersion(s, 'elixir', 'long');
    expect(s.day.steps.elixir.version).toBe('long');
    const idle = fresh();
    expect(undoStep(idle, 'elixir')).toBe(idle);
    const ended = endDay(markStepDone(fresh(), 'meditate'));
    expect(canUndoStep(ended, 'meditate')).toBe(false);
    expect(undoStep(ended, 'meditate')).toBe(ended);
    expect(ended.day.stardust).toBeGreaterThan(0);
  });
  it('undoes an extra tool and a second complete does not double its joules', () => {
    const a = fresh();
    const id = extraTool(a);
    let s = completeTool(addToToday(a, id, true), id);
    expect(dayJoules(s).base).toBe(3);
    expect(canUndoTool(s, id)).toBe(true);
    s = undoTool(s, id);
    expect(s.day.toolsDone).toEqual([]);
    expect(dayJoules(s).base).toBe(0);
    s = completeTool(s, id);
    expect(s.day.toolsDone).toEqual([id]);
    expect(dayJoules(s).base).toBe(3);
    expect(undoTool(endDay(completeTool(addToToday(fresh(), id, true), id)), id).day.toolsDone).toEqual([id]);
  });
  it('a reminder sync would see the card as not done after undo', () => {
    const s = undoStep(markStepDone(fresh(), 'meditate'), 'meditate');
    expect(s.day.steps.meditate.status).toBe('idle');
    expect(stepsDone(s)).toBe(0);
  });
  it('records completedAt when a card is finished and clears it on undo (cancels a pending 5-min nudge)', () => {
    const at = '2026-12-03T16:02:00.000Z';
    const m = markStepDone(fresh(), 'meditate', at);
    expect(m.day.completedAt.meditate).toBe(at);
    expect(undoStep(m, 'meditate').day.completedAt.meditate).toBeUndefined();
    const a = fresh();
    const id = extraTool(a);
    const t1 = completeTool(addToToday(a, id, true), id, at);
    expect(t1.day.completedAt[`tool:${id}`]).toBe(at);
    expect(undoTool(t1, id).day.completedAt[`tool:${id}`]).toBeUndefined();
  });
});

describe('momentum / 2x', () => {
  it('a charged wand doubles the day\'s joules, whatever the order', () => {
    let s = updateSettings(fresh(), { ignoreStardustCost: true });
    s = startStep(s, 'elixir');
    s = setStepData(s, 'elixir', 'water', true);
    s = completeStep(s, 'elixir');
    expect(dayJoules(s)).toEqual({ base: 5, multiplier: 1, total: 5 });
    s = startStep(s, 'momentum');
    s = addTimedProgress(s, 'momentum', 60);
    expect(wandCharged(s)).toBe(false);
    s = addTimedProgress(s, 'momentum', 120);
    expect(wandCharged(s)).toBe(true);
    expect(dayJoules(s)).toEqual({ base: 10, multiplier: 2, total: 20 });
  });
});

describe('tap steps', () => {
  const free = () => updateSettings(fresh(), { ignoreStardustCost: true });
  it('elixir: short needs water; long needs water and food', () => {
    let s = startStep(free(), 'elixir');
    expect(canComplete(s, 'elixir')).toBe(false);
    s = setStepData(s, 'elixir', 'water', true);
    expect(canComplete(s, 'elixir')).toBe(true);
    let l = selectVersion(free(), 'elixir', 'long');
    l = setStepData(startStep(l, 'elixir'), 'elixir', 'water', true);
    expect(canComplete(l, 'elixir')).toBe(false);
    l = setStepData(l, 'elixir', 'food', true);
    expect(canComplete(l, 'elixir')).toBe(true);
  });
  it('movement counts ticked moves', () => {
    let s = startStep(free(), 'movement');
    s = setStepData(setStepData(s, 'movement', 'm0', true), 'movement', 'm1', true);
    expect(canComplete(s, 'movement')).toBe(false);
    s = setStepData(s, 'movement', 'm2', true);
    expect(completeStep(s, 'movement').day.steps.movement.status).toBe('done');
  });
  it('transformation counts today\'s outfit plus checked actions on today\'s list', () => {
    let s = startStep(free(), 'transformation');
    const ids = s.day.mirror.actionIds;
    expect(ids.length).toBeGreaterThan(0);
    expect(canComplete(s, 'transformation')).toBe(false);
    for (const id of ids.slice(0, -1)) s = setStepData(s, 'transformation', mirrorKey(id), true);
    expect(canComplete(s, 'transformation')).toBe(false);
    s = setStepData(s, 'transformation', mirrorKey(ids[ids.length - 1]), true);
    expect(canComplete(s, 'transformation')).toBe(false); // today's outfit is still missing
    s = wearPiece(s, 'shoes', 'w-shoes-boots');
    expect(canComplete(s, 'transformation')).toBe(true);
  });
  it('spell comes with one suggested tool, so you can finish once you begin', () => {
    const s = startStep(free(), 'spell');
    expect(s.day.spellToolIds).toHaveLength(1);
    expect(canComplete(s, 'spell')).toBe(true);
    expect(completeStep(s, 'spell').day.steps.spell.status).toBe('done');
    expect(toggleSpellTool(s, LOCKED_TOOL).day.spellToolIds).toEqual(s.day.spellToolIds);
  });
  it('spell tools can still be chosen before beginning the step', () => {
    const suggested = free().day.spellToolIds[0];
    const other = TOOL_IDS.find((id) => id !== suggested && id !== LOCKED_TOOL)!;
    const s = toggleSpellTool(free(), other);
    expect(s.day.spellToolIds).toContain(other);
    expect(s.day.steps.spell.status).toBe('idle');
  });
  it('star jar counts stars typed today; empty notes ignored', () => {
    let s = startStep(free(), 'starjar');
    s = addStar(s, '   ');
    expect(s.stars).toHaveLength(0);
    s = addStar(s, 'Good coffee');
    expect(canComplete(s, 'starjar')).toBe(true);
    let l = selectVersion(free(), 'starjar', 'long');
    l = addStar(addStar(startStep(l, 'starjar'), 'a'), 'b');
    expect(canComplete(l, 'starjar')).toBe(false);
    l = addStar(l, 'c');
    expect(canComplete(l, 'starjar')).toBe(true);
  });
  it('star notes can be long and multiline, up to the limit', () => {
    const long = 'line one\nline two\n' + 'x'.repeat(500);
    expect(addStar(fresh(), long).stars[0].text).toBe(long);
    expect(addStar(fresh(), 'y'.repeat(STAR_NOTE_MAX + 50)).stars[0].text).toHaveLength(STAR_NOTE_MAX);
    expect(STAR_NOTE_MAX).toBeGreaterThan(140);
  });
  it('nothing works after the day has ended', () => {
    let s = endDay(free());
    s = startStep(s, 'elixir');
    expect(s.day.steps.elixir.status).toBe('idle');
  });
});

describe('toolbox', () => {
  it('pin, star, only unlocked tools', () => {
    let s = pinTool(fresh(), 'tool1', true);
    s = starTool(s, 'tool1', true);
    expect(s.tools.tool1).toMatchObject({ pinned: true, starred: true });
    expect(pinTool(fresh(), LOCKED_TOOL, true).tools[LOCKED_TOOL].pinned).toBe(false);
    expect(pinTool(s, 'tool1', false).tools.tool1.pinned).toBe(false);
  });
  it('sections: create, rename, move, delete sends tools back to unsorted', () => {
    let s = createSection(fresh(), '  Calm  ');
    expect(s.sections[0].name).toBe('Calm');
    expect(createSection(s, '   ').sections).toHaveLength(1);
    const id = s.sections[0].id;
    s = moveTool(s, 'tool3', id);
    expect(s.tools.tool3.sectionId).toBe(id);
    expect(moveTool(s, 'tool3', 'nope').tools.tool3.sectionId).toBe(id);
    s = renameSection(s, id, 'Chill');
    expect(s.sections[0].name).toBe('Chill');
    s = deleteSection(s, id);
    expect(s.tools.tool3.sectionId).toBeNull();
    expect(s.sections).toHaveLength(0);
  });
  it('extra tools in today\'s list = pinned (every day) + added for today only', () => {
    let s = pinTool(fresh(), 'tool1', true);
    s = addToToday(s, 'tool3', true);
    expect(dayTools(s)).toEqual(listed(s, 'tool1', 'tool3'));
    expect(addToToday(s, LOCKED_TOOL, true).day.addedTools).toEqual(['tool3']); // locked tool
    s = addToToday(s, 'tool3', false);
    expect(dayTools(s)).toEqual(listed(s, 'tool1'));
    // next day: pinned stays, added-today is gone
    s = addToToday(s, 'tool2', true);
    const n = rollover(s, '2026-12-02');
    expect(dayTools(n)).toEqual(listed(n, 'tool1'));
  });
  it('extra tools can be done once per day, earn joules', () => {
    let s = updateSettings(addToToday(pinTool(fresh(), 'tool1', true), 'tool2', true), { ignoreStardustCost: true });
    s = completeTool(s, 'tool1');
    s = completeTool(s, 'tool2');
    expect(dayJoules(s).base).toBe(6);
    expect(completeTool(s, 'tool1').day.toolsDone).toHaveLength(2);
    const leftover = TOOL_IDS.find((id) => id !== LOCKED_TOOL && !fresh().day.spellToolIds.includes(id))!;
    expect(completeTool(updateSettings(fresh(), { ignoreStardustCost: true }), leftover).day.toolsDone).toHaveLength(0); // not in today's list
    expect(completeTool(updateSettings(fresh(), { ignoreStardustCost: false }), 'tool1').day.toolsDone).toHaveLength(0);
  });
});

describe('versions unlock with level', () => {
  it('placeholder unlock levels: first two at level 1, the rest later, in order', () => {
    expect(VERSIONS.map((v) => v.id)).toEqual(['short', 'long', 'v3', 'v4']);
    expect(VERSIONS[0].unlockLevel).toBe(1);
    for (let i = 1; i < VERSIONS.length; i++) expect(VERSIONS[i].unlockLevel).toBeGreaterThanOrEqual(VERSIONS[i - 1].unlockLevel);
  });
  it('locked versions cannot be selected; earlier ones stay selectable', () => {
    let s = selectVersion(fresh(), 'elixir', 'v3');
    expect(s.day.steps.elixir.version).toBe('short'); // locked at level 1
    expect(isVersionUnlocked(1, 'v3')).toBe(false);
    s = { ...s, level: 2 };
    s = selectVersion(s, 'elixir', 'v3');
    expect(s.day.steps.elixir.version).toBe('v3');
    s = selectVersion(s, 'elixir', 'short'); // going back is fine
    expect(s.day.steps.elixir.version).toBe('short');
    expect(selectVersion({ ...s, level: 2 }, 'elixir', 'v4').day.steps.elixir.version).toBe('short');
    expect(selectVersion({ ...s, level: 4 }, 'elixir', 'v4').day.steps.elixir.version).toBe('v4');
  });
  it('higher versions ask for more and pay more', () => {
    let s = updateSettings({ ...fresh(), level: 4 }, { ignoreStardustCost: true });
    s = selectVersion(s, 'starjar', 'v4');
    s = startStep(s, 'starjar');
    for (let i = 0; i < 6; i++) s = addStar(s, `s${i}`);
    expect(canComplete(s, 'starjar')).toBe(false);
    s = addStar(s, 's7');
    expect(canComplete(s, 'starjar')).toBe(true);
    expect(dayJoules(completeStep(s, 'starjar')).base).toBe(20);
  });
});

describe('day / night theme', () => {
  it('follows the local hour', () => {
    expect(resolveThemeMode(DAY_STARTS_HOUR)).toBe('day');
    expect(resolveThemeMode(12)).toBe('day');
    expect(resolveThemeMode(NIGHT_STARTS_HOUR - 1)).toBe('day');
    expect(resolveThemeMode(NIGHT_STARTS_HOUR)).toBe('night');
    expect(resolveThemeMode(23)).toBe('night');
    expect(resolveThemeMode(0)).toBe('night');
    expect(resolveThemeMode(DAY_STARTS_HOUR - 1)).toBe('night');
  });
  it('tester override wins', () => {
    expect(resolveThemeMode(23, 'day')).toBe('day');
    expect(resolveThemeMode(12, 'night')).toBe('night');
    expect(resolveThemeMode(12, 'auto')).toBe('day');
  });
  it('Auto uses the user day start/end when both are set, otherwise 6:00-18:00', () => {
    const day = { dayStart: '08:00', dayEnd: '22:00' };
    expect(resolveThemeMode(7, 'auto', day)).toBe('night');
    expect(resolveThemeMode({ hour: 8, minute: 0 }, 'auto', day)).toBe('day');
    expect(resolveThemeMode({ hour: 21, minute: 59 }, 'auto', day)).toBe('day');
    expect(resolveThemeMode({ hour: 22, minute: 0 }, 'auto', day)).toBe('night');
    expect(resolveThemeMode(12, 'auto', { dayStart: '08:00' })).toBe('day'); // incomplete -> fallback
    expect(resolveThemeMode(19, 'auto', { dayStart: '08:00' })).toBe('night');
    expect(resolveThemeMode({ hour: 8, minute: 29 }, 'auto', { dayStart: '08:30', dayEnd: '20:15' })).toBe('night');
    expect(resolveThemeMode({ hour: 8, minute: 30 }, 'auto', { dayStart: '08:30', dayEnd: '20:15' })).toBe('day');
    expect(resolveThemeMode({ hour: 20, minute: 14 }, 'auto', { dayStart: '08:30', dayEnd: '20:15' })).toBe('day');
    expect(resolveThemeMode({ hour: 20, minute: 15 }, 'auto', { dayStart: '08:30', dayEnd: '20:15' })).toBe('night');
  });
  it('a day that wraps midnight still works, and a forced look still wins', () => {
    const nightShift = { dayStart: '22:00', dayEnd: '06:00' };
    expect(resolveThemeMode(23, 'auto', nightShift)).toBe('day');
    expect(resolveThemeMode(5, 'auto', nightShift)).toBe('day');
    expect(resolveThemeMode(6, 'auto', nightShift)).toBe('night');
    expect(resolveThemeMode(12, 'auto', nightShift)).toBe('night');
    expect(resolveThemeMode(5, 'night', nightShift)).toBe('night');
  });
});

describe('end of day, envelope, levels, chests', () => {
  function bigDay() {
    let s = updateSettings(fresh(), { ignoreStardustCost: true });
    for (const id of STEP_IDS) s = selectVersion(s, id, 'long');
    s = startStep(s, 'meditate');
    s = addTimedProgress(s, 'meditate', 900);
    s = startStep(s, 'momentum');
    s = addTimedProgress(s, 'momentum', 600);
    return s;
  }
  it('end of day seals joules (with 2x) in an envelope; opening collects them', () => {
    let s = endDay(bigDay());
    expect(s.day.ended).toBe(true);
    expect(s.envelopes[0]).toMatchObject({ base: 20, multiplier: 2, joules: 40, opened: false });
    expect(s.totalJoules).toBe(0);
    s = openEnvelope(s, s.envelopes[0].id);
    expect(s.totalJoules).toBe(40);
    expect(s.levelJoules).toBe(40);
    expect(s.level).toBe(1);
    expect(s.chests).toHaveLength(0);
    expect(openEnvelope(s, s.envelopes[0].id).totalJoules).toBe(40); // no double collect
  });
  it('no level-up means no chest: the flow ends at the envelope', () => {
    const s = openEnvelope(endDay(bigDay()), 'env1');
    expect(s.level).toBe(1);
    expect(s.chests).toHaveLength(0);
    expect(s.envelopes[0].result?.chestIds).toEqual([]);
    expect(s.rewardHistory).toEqual([]);
  });
  it('enough joules level up and give a chest', () => {
    let s = bigDay();
    s = { ...s, levelJoules: joulesForLevel(1) - 10 };
    s = openEnvelope(endDay(s), 'env1', seq(0));
    expect(s.level).toBe(2);
    expect(s.levelJoules).toBe(30);
    expect(s.chests).toHaveLength(1);
    expect(s.chests[0]).toMatchObject({ level: 2, opened: false });
    expect(s.envelopes[0].result).toMatchObject({ levelBefore: 1, levelAfter: 2, joulesAfter: 30 });
  });
  it('can gain several levels at once, one chest each', () => {
    let s = bigDay();
    s = { ...s, levelJoules: joulesForLevel(1) + joulesForLevel(2) + joulesForLevel(3) - 5 };
    s = openEnvelope(endDay(s), 'env1');
    expect(s.level).toBe(4);
    expect(s.levelJoules).toBe(35);
    expect(s.chests.map((c) => c.level)).toEqual([2, 3, 4]);
    for (let i = 1; i < s.chests.length; i++) expect(s.chests[i].rewardType).not.toBe(s.chests[i - 1].rewardType);
  });
  it('opening a tool chest unlocks the next locked tool; others are placeholders', () => {
    let s = bigDay();
    s = { ...s, chests: [{ id: 'c1', level: 2, rewardType: 'tool', opened: false }, { id: 'c2', level: 3, rewardType: 'song', opened: false }] };
    s = openChest(s, 'c1');
    expect(s.chests[0]).toMatchObject({ opened: true, unlockedToolId: TOOL_IDS[STARTING_UNLOCKED_TOOLS] });
    expect(s.tools[TOOL_IDS[STARTING_UNLOCKED_TOOLS]].unlocked).toBe(true);
    s = openChest(s, 'c2');
    expect(s.chests[1].unlockedToolId).toBeUndefined();
    expect(Object.values(s.tools).filter((t) => t.unlocked)).toHaveLength(STARTING_UNLOCKED_TOOLS + 1);
  });
});

describe('reward picker', () => {
  it('has the 10 spec reward types', () => expect(new Set(REWARD_TYPES).size).toBe(10));
  it('never repeats the previous type (simulated 500 level-ups, adversarial rng)', () => {
    for (const rng of [() => 0, () => 0.999999, Math.random]) {
      const hist: (typeof REWARD_TYPES)[number][] = [];
      for (let i = 0; i < 500; i++) {
        const t = pickRewardType(hist, rng);
        expect(t).not.toBe(hist[hist.length - 1]);
        hist.push(t);
      }
    }
  });
  it('rotates through all types before repeating, when possible', () => {
    const hist: (typeof REWARD_TYPES)[number][] = [];
    for (let i = 0; i < 10; i++) hist.push(pickRewardType(hist, Math.random));
    expect(new Set(hist.slice(0, 5)).size).toBe(5);
  });
});

describe('days', () => {
  it('rollover auto-ends an unfinished day and starts a fresh one', () => {
    let s = updateSettings(fresh(), { ignoreStardustCost: true });
    s = setStepData(startStep(s, 'elixir'), 'elixir', 'water', true);
    s = completeStep(s, 'elixir');
    s = addStar(s, 'x');
    expect(rollover(s, '2026-12-01')).toBe(s); // same day: untouched
    const n = rollover(s, '2026-12-02');
    expect(n.day.dayKey).toBe('2026-12-02');
    expect(stepsDone(n)).toBe(0);
    expect(n.envelopes[0]).toMatchObject({ dayKey: '2026-12-01', joules: 5 });
    expect(n.stars).toHaveLength(1); // jar keeps stars
  });
  it('an empty day that rolls over leaves no envelope behind', () => {
    const n = rollover(fresh(), '2026-12-02');
    expect(n.day.dayKey).toBe('2026-12-02');
    expect(n.envelopes).toHaveLength(0);
  });
  it('tester force-new-day gives a distinct key that does not auto-roll again', () => {
    const f = rollover(fresh(), '2026-12-01', true);
    expect(f.day.dayKey).toBe('2026-12-01~1');
    expect(rollover(f, '2026-12-01')).toBe(f);
  });
});

describe('momentum music list', () => {
  it('6-10 tracks with unique ids, credits and a real bundled file', () => {
    expect(MUSIC_TRACKS.length).toBeGreaterThanOrEqual(6);
    expect(MUSIC_TRACKS.length).toBeLessThanOrEqual(10);
    expect(new Set(MUSIC_TRACKS.map((x) => x.id)).size).toBe(MUSIC_TRACKS.length);
    let bytes = 0;
    for (const x of MUSIC_TRACKS) {
      expect(x.artist && x.license && x.licenseUrl && x.sourceUrl.startsWith('https://')).toBeTruthy();
      expect(creditLine(x)).toContain(x.title);
      const f = `public/music/${x.file}`;
      expect(existsSync(f)).toBe(true);
      bytes += statSync(f).size;
      expect(trackById(x.id)).toBe(x);
    }
    expect(bytes).toBeLessThan(25 * 1024 * 1024);
  });
  it('no paste-a-link setting any more', () => {
    expect('musicUrl' in fresh().settings).toBe(false);
    expect(fresh().settings.musicTrackId).toBe('');
  });
});

describe('sanity', () => {
  it('tool ids match toolbox state', () => expect(Object.keys(fresh().tools)).toEqual(TOOL_IDS));
});
