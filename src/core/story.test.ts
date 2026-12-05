import { describe, expect, it } from 'vitest';
import {
  CHARACTERS, SIDE_QUEST_JOULES, STORY, applyStoryProgress, beatAt, clearStoryPopup, createInitialState, dayJoules, endDay, eveningRecap, fillTool, linesReadInScene, linesUnlocked, markStepDone,
  addToToday, markVisitSeen, migrateStory, rollover, setSideQuest, stepsDoneToday, storyLength, storyRanOut, todayScene, undoStep, visitOpen, feedbackBetween, STEP_IDS, completeTool,
} from '.';

const D = '2026-12-03';
const allLines = () => STORY.reduce((n, sc) => n + sc.lines.length, 0);

describe('morning visit and daily story', () => {
  it('sample scenes are marked, have a known character, a title, and enough lines that a 7-step day does not finish a scene', () => {
    expect(STORY.length).toBeGreaterThanOrEqual(3);
    // Before any line is read, the path is just the opening node.
    expect(storyLength()).toBe(STORY[0].lines.length);
    expect(allLines()).toBe(60);
    for (const sc of STORY) {
      expect(sc.sample).toBe(true);
      expect(CHARACTERS[sc.character]).toBeTruthy();
      expect(sc.title.length).toBeGreaterThan(0);
      expect(sc.lines.length).toBeGreaterThanOrEqual(10);
      expect(sc.spellLine).toContain('{tool}');
    }
    expect(Object.values(CHARACTERS).every((c) => c.sample)).toBe(true);
    expect(STORY[0].lines.length).toBeGreaterThan(7);
  });

  it('the visit shows once the day start time has passed (08:00 if not set)', () => {
    expect(visitOpen({ hour: 7, minute: 59 }, null)).toBe(false);
    expect(visitOpen({ hour: 8, minute: 0 }, null)).toBe(true);
    expect(visitOpen({ hour: 9, minute: 15 }, '09:30')).toBe(false);
    expect(visitOpen({ hour: 9, minute: 30 }, '09:30')).toBe(true);
  });

  it('each finished step of the 7 Ms unlocks the next story line, as a popup', () => {
    let s = createInitialState(D);
    expect(s.story.line).toBe(0);
    expect(linesUnlocked(s)).toBe(0);
    expect(s.day.storyPopup).toBeNull();
    STEP_IDS.forEach((id, i) => {
      s = markStepDone(s, id);
      expect(s.story.line).toBe(i + 1);
      expect(s.day.storyPopup).toBe(i);
      expect(beatAt(i)?.text).toBe(STORY[0].lines[i]);
      s = clearStoryPopup(s);
    });
    expect(s.story.line).toBe(7);
    expect(linesReadInScene(s, STORY[0].id)).toHaveLength(7);
    expect(todayScene(s).id).toBe(STORY[0].id);
  });

  it('a short day leaves the story where it stopped; the next day starts at the next line', () => {
    let s = createInitialState(D);
    s = markStepDone(s, 'elixir');
    s = markStepDone(s, 'movement');
    s = markStepDone(s, 'starjar');
    expect(s.story.line).toBe(3);
    s = rollover(s, '2026-12-04');
    expect(s.story.line).toBe(3);
    expect(s.day.storyAtStart).toBe(3);
    expect(stepsDoneToday(s)).toBe(0);
    expect(s.day.storyPopup).toBeNull();
    s = markStepDone(s, 'elixir');
    expect(s.story.line).toBe(4);
    expect(s.day.storyPopup).toBe(3);
    expect(beatAt(3)?.text).toBe(STORY[0].lines[3]);
  });

  it('skipped calendar days do not skip story lines', () => {
    let s = createInitialState(D);
    s = rollover(s, '2026-12-10');
    expect(s.story.line).toBe(0);
    s = markStepDone(s, 'elixir');
    s = rollover(s, '2026-12-20');
    expect(s.story.line).toBe(1);
    expect(todayScene(s).id).toBe(STORY[0].id);
  });

  it('when a scene runs out, the next step flows into the next scene and the popup names the new character', () => {
    let s = createInitialState(D);
    const firstLen = STORY[0].lines.length;
    s = { ...s, story: { ...s.story, line: firstLen, seen: firstLen }, day: { ...s.day, storyAtStart: firstLen } };
    s = markStepDone(s, 'elixir');
    expect(s.story.line).toBe(firstLen + 1);
    const beat = beatAt(s.day.storyPopup as number, s);
    expect(s.day.storyPopup).toBe(firstLen);
    expect(beat?.firstOfScene).toBe(true);
    expect(beat?.scene.id).toBe(STORY[1].id);
    expect(beat?.scene.character).toBe(STORY[1].character);
    expect(beat?.scene.title).toBe(STORY[1].title);
    expect(todayScene(s).id).toBe(STORY[1].id);
    expect(linesReadInScene(s, STORY[1].id)).toHaveLength(1);
    expect(linesReadInScene(s, STORY[0].id)).toHaveLength(firstLen);
  });

  it('undo takes back the line that step unlocked, and redo does not show the popup again', () => {
    let s = markStepDone(createInitialState(D), 'elixir');
    expect(s.day.storyPopup).toBe(0);
    s = clearStoryPopup(s);
    s = markStepDone(s, 'movement');
    expect(s.story.line).toBe(2);
    expect(s.day.storyPopup).toBe(1);
    s = undoStep(s, 'elixir');
    expect(s.story.line).toBe(1);
    expect(s.day.storyPopup).toBeNull();
    s = markStepDone(s, 'elixir');
    expect(s.story.line).toBe(2);
    expect(s.day.storyPopup).toBeNull();
    expect(s.story.seen).toBeGreaterThanOrEqual(2);
  });

  it('finishing a Toolbox tool does not unlock a story line', () => {
    let s = createInitialState(D);
    s = { ...s, day: { ...s.day, stardust: 100 } };
    const toolId = s.day.spellToolIds[0] === 'tool1' ? 'tool2' : 'tool1';
    // Tools have to be on today's list and paid in stardust; they are not one of the 7 M's.
    s = completeTool(addToToday(s, toolId, true), toolId);
    expect(s.day.toolsDone).toContain(toolId);
    expect(s.story.line).toBe(0);
    expect(s.day.storyPopup).toBeNull();
  });

  it('after an ending\'s last line, the next finished step shows a once-only ending popup', () => {
    let s = createInitialState(D);
    const path = ['s1', 's2', 's3', 'p1', 's5', 'p5', 'endA'];
    s = { ...s, story: { ...s.story, path } };
    const total = storyLength(s);
    s = { ...s, story: { ...s.story, line: total, seen: total }, day: { ...s.day, storyAtStart: total } };
    expect(storyRanOut(s)).toBe(true);
    s = markStepDone(s, 'elixir');
    expect(s.story.line).toBe(total);
    expect(s.day.storyPopup).toBe('end');
    expect(s.story.endSeen).toBe(true);
    s = clearStoryPopup(s);
    s = markStepDone(s, 'movement');
    expect(s.day.storyPopup).toBeNull();
    s = undoStep(s, 'elixir');
    s = markStepDone(s, 'elixir');
    expect(s.day.storyPopup).toBeNull();
  });

  it('migrateStory converts an old chapter (and today\'s old visible lines) into a line index', () => {
    const len0 = STORY[0].lines.length;
    const len1 = STORY[1].lines.length;
    expect(migrateStory(undefined).line).toBe(0); // saves from before the story start at the first line
    expect(migrateStory({ chapter: 0 }).line).toBe(1); // old model always showed the first morning line
    expect(migrateStory({ chapter: 1 }).line).toBe(len0 + 1);
    expect(migrateStory({ chapter: 2 }).line).toBe(len0 + len1 + 1);
    // Mid-day: 2 steps used to unlock a second line (milestone at 2).
    const mid = migrateStory({ chapter: 0 }, { steps: { elixir: { status: 'done' }, movement: { status: 'done' } } });
    expect(mid.line).toBe(2);
    expect(mid.seen).toBe(2);
    // New-format saves keep their line index.
    expect(migrateStory({ line: 9, seen: 9, endSeen: false }).line).toBe(9);
    // Past the old last scene: the old straight order is followed into s3 (the branch that matches it), then the s3 fork waits.
    const done = migrateStory({ chapter: 99 });
    expect(done.path).toEqual(['s1', 's2', 's3']);
    expect(done.line).toBe(STORY[0].lines.length + STORY[1].lines.length + STORY[2].lines.length);
    expect(done.choices).toEqual([{ node: 's2', pick: 'A', on: '', at: 0, startBefore: 0, migrated: true }]);
    expect(done.endSeen).toBe(false);
  });

  it("tonight's letter recaps today's lines and teases a continuation without skipping ahead", () => {
    let s = markStepDone(createInitialState(D), 'elixir');
    s = markStepDone(s, 'movement');
    s = endDay(s);
    const env = s.envelopes[0];
    expect(env.storyFrom).toBe(0);
    expect(env.storyTo).toBe(2);
    expect(env.sceneId).toBe(STORY[0].id);
    const recap = eveningRecap(env.storyFrom!, env.storyTo!);
    expect(recap.beats.map((b) => b.text)).toEqual(STORY[0].lines.slice(0, 2));
    expect(recap.more).toBe(true);
    expect(recap.ended).toBe(false);
    // The next unread line is not part of the letter.
    expect(recap.beats.some((b) => b.text === STORY[0].lines[2])).toBe(false);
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

  it('applyStoryProgress is a no-op when the step count did not change', () => {
    const s = createInitialState(D);
    expect(applyStoryProgress(s)).toBe(s);
  });
});
