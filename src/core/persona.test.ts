import { describe, expect, it } from 'vitest';
import {
  ABILITIES,
  MAX_ABILITIES,
  NAME_MAX,
  PROBLEMS,
  TOOLS,
  TOOL_IDS,
  completePersona,
  confirmGoal,
  createInitialState,
  emptyPersona,
  personaStepReady,
  problemById,
  setPersonaLook,
  setPersonaName,
  splitByProblem,
  toggleAbility,
  toolsForProblem,
} from './index';

const fresh = () => createInitialState('2026-12-03');

describe('persona walkthrough', () => {
  it('starts empty and incomplete', () => {
    const p = fresh().persona;
    expect(p).toEqual(emptyPersona());
    expect(p.complete).toBe(false);
  });
  it('name is capped and each step says when it is ready', () => {
    let s = setPersonaName(fresh(), 'x'.repeat(NAME_MAX + 10));
    expect(s.persona.name).toHaveLength(NAME_MAX);
    expect(personaStepReady(fresh().persona, 0)).toBe(false);
    expect(personaStepReady(setPersonaName(fresh(), 'Nova').persona, 0)).toBe(true);
    expect(personaStepReady(fresh().persona, 1)).toBe(false);
    s = toggleAbility(s, ABILITIES[0].id);
    expect(personaStepReady(s.persona, 1)).toBe(true);
    expect(personaStepReady(fresh().persona, 2)).toBe(true); // look has defaults
    expect(personaStepReady(s.persona, 3)).toBe(false);
  });
  it('abilities toggle, ignore unknown ids and stop at the max', () => {
    let s = fresh();
    for (const a of ABILITIES.slice(0, MAX_ABILITIES + 2)) s = toggleAbility(s, a.id);
    expect(s.persona.abilities).toHaveLength(MAX_ABILITIES);
    expect(toggleAbility(s, 'nope')).toBe(s);
    s = toggleAbility(s, ABILITIES[0].id);
    expect(s.persona.abilities).toHaveLength(MAX_ABILITIES - 1);
  });
  it('look changes one piece at a time', () => {
    const s = setPersonaLook(fresh(), { color: '#123456' });
    expect(s.persona.look.color).toBe('#123456');
    expect(s.persona.look.face).toBe(fresh().persona.look.face);
  });
  it('yes saves the opposite as the goal feeling; unknown problems are ignored', () => {
    const pr = PROBLEMS[0];
    const s = confirmGoal(fresh(), pr.id);
    expect(s.persona.problemId).toBe(pr.id);
    expect(s.persona.goalFeeling).toBe(pr.oppositeTitle);
    expect(s.persona.goalLong).toBe(pr.opposite);
    expect(confirmGoal(fresh(), 'nope')).toEqual(fresh());
    expect(personaStepReady(s.persona, 3)).toBe(true);
  });
  it('completePersona needs name, an ability and a goal; then marks complete', () => {
    expect(completePersona(fresh()).persona.complete).toBe(false);
    let s = confirmGoal(toggleAbility(setPersonaName(fresh(), '  Nova '), 'calm'), 'overwhelm');
    s = completePersona(s);
    expect(s.persona).toMatchObject({ name: 'Nova', complete: true, problemId: 'overwhelm', goalFeeling: 'Calm', goalLong: 'Calm, one thing at a time' });
  });
  it('every problem has a 1 or 2 word title, a 1 or 2 word opposite title, an opposite and a line', () => {
    for (const p of PROBLEMS) {
      expect(p.opposite && p.line && problemById(p.id)).toBeTruthy();
      expect(p.title.trim().split(/\s+/).length).toBeLessThanOrEqual(2);
      expect(p.oppositeTitle.trim().split(/\s+/).length).toBeLessThanOrEqual(2);
    }
    expect(new Set(PROBLEMS.map((p) => p.id)).size).toBe(PROBLEMS.length);
  });
});

describe('imported toolbox', () => {
  it('has 20 to 40 tools with unique ids matching TOOL_IDS', () => {
    expect(TOOLS.length).toBeGreaterThanOrEqual(20);
    expect(TOOLS.length).toBeLessThanOrEqual(40);
    expect(new Set(TOOLS.map((t) => t.id)).size).toBe(TOOLS.length);
    expect(TOOL_IDS).toEqual(TOOLS.map((t) => t.id));
  });
  it('every tool supports at least one known problem; every problem has tools', () => {
    for (const t of TOOLS) {
      expect(t.name.length).toBeGreaterThan(0);
      expect(t.problems.length).toBeGreaterThan(0);
      for (const id of t.problems) expect(problemById(id)).toBeDefined();
    }
    for (const p of PROBLEMS) expect(toolsForProblem(p.id).length).toBeGreaterThan(0);
  });
  it('matching tools come first and nothing is lost', () => {
    const items = TOOL_IDS.map((id) => ({ id }));
    const { matching, other } = splitByProblem(items, 'procrastination');
    expect(matching.length).toBeGreaterThan(0);
    expect(matching.length + other.length).toBe(items.length);
    expect(matching.every((m) => toolsForProblem('procrastination').includes(m.id))).toBe(true);
    expect(splitByProblem(items, null)).toEqual({ matching: [], other: items });
  });
});
