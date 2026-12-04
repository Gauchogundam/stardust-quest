import { describe, expect, it } from 'vitest';
import {
  CHARACTERS, SIDE_QUEST_JOULES, STORY, STORY_MILESTONES, createInitialState, dayJoules, endDay, fillTool, linesUnlocked, markStepDone,
  markVisitSeen, rollover, setSideQuest, stepsToNextLine, todayScene, visitOpen, feedbackBetween, STEP_IDS, sceneForChapter,
} from '.';

const D = '2026-12-03';

describe('morning visit and daily story', () => {
  it('sample scenes are marked, have a known character, lines and an evening line', () => {
    expect(STORY.length).toBeGreaterThanOrEqual(3);
    for (const sc of STORY) {
      expect(sc.sample).toBe(true);
      expect(CHARACTERS[sc.character]).toBeTruthy();
      expect(sc.lines.length).toBe(STORY_MILESTONES.length + 1);
      expect(sc.eveningLine.length).toBeGreaterThan(0);
      expect(sc.spellLine).toContain('{tool}');
    }
    expect(Object.values(CHARACTERS).every((c) => c.sample)).toBe(true);
  });
  it('the visit shows once the day start time has passed (08:00 if not set)', () => {
    expect(visitOpen({ hour: 7, minute: 59 }, null)).toBe(false);
    expect(visitOpen({ hour: 8, minute: 0 }, null)).toBe(true);
    expect(visitOpen({ hour: 9, minute: 15 }, '09:30')).toBe(false);
    expect(visitOpen({ hour: 9, minute: 30 }, '09:30')).toBe(true);
  });
  it('doing the 7 Ms unlocks the scene line by line', () => {
    let s = createInitialState(D);
    expect(linesUnlocked(s)).toBe(1);
    expect(stepsToNextLine(s)).toBe(2);
    STEP_IDS.forEach((id, i) => {
      s = markStepDone(s, id);
      const n = i + 1;
      expect(linesUnlocked(s)).toBe(1 + STORY_MILESTONES.filter((m) => n >= m).length);
    });
    expect(linesUnlocked(s)).toBe(4);
    expect(stepsToNextLine(s)).toBeNull();
  });
  it('the story moves on by days played, not calendar days', () => {
    let s = createInitialState(D);
    expect(todayScene(s).id).toBe(STORY[0].id);
    // A whole week skipped with nothing done: still scene 1.
    s = rollover(s, '2026-12-10');
    expect(s.story.chapter).toBe(0);
    // Play one day, then come back after a gap: exactly one scene further.
    s = markStepDone(s, 'elixir');
    s = rollover(s, '2026-12-20');
    expect(s.story.chapter).toBe(1);
    expect(todayScene(s).id).toBe(STORY[1].id);
  });
  it('past the last sample scene it stays on the last one (nothing breaks)', () => {
    expect(sceneForChapter(999).id).toBe(STORY[STORY.length - 1].id);
    expect(sceneForChapter(-3).id).toBe(STORY[0].id);
  });
  it("tonight's envelope carries today's scene for the evening story line", () => {
    let s = markStepDone(createInitialState(D), 'elixir');
    s = endDay(s);
    expect(s.envelopes[0].sceneId).toBe(STORY[0].id);
  });
  it('the side quest is optional and pays a small bonus when done', () => {
    let s = markStepDone(createInitialState(D), 'elixir');
    const base = dayJoules(s).base;
    s = setSideQuest(s, 'accepted');
    expect(dayJoules(s).base).toBe(base);
    const done = setSideQuest(s, 'done');
    expect(dayJoules(done).base).toBe(base + SIDE_QUEST_JOULES);
    expect(feedbackBetween(s, done)).toContain('step');
    expect(setSideQuest(endDay(done), 'none').day.visit.sideQuest).toBe('done');
  });
  it('marks the visit seen once', () => {
    const s = markVisitSeen(createInitialState(D));
    expect(s.day.visit.seen).toBe(true);
    expect(markVisitSeen(s)).toBe(s);
  });
  it('fills the tool name into the spell line', () => {
    expect(fillTool('Try {tool} today.', 'Get sunlight')).toBe('Try ‘Get sunlight’ today.');
    expect(fillTool('Try {tool}.', '')).toBe('Try one tool from your Toolbox.');
  });
});
