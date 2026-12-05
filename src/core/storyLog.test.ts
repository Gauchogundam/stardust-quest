import { describe, expect, it } from 'vitest';
import {
  STEP_IDS, STORY, clearStoryPopup, createInitialState, endDay, markStepDone, repairStory, rewindStory, rollover, storyLength, storyLog, type GameState,
} from '.';

const allSteps = (s: GameState) => STEP_IDS.reduce((x, id) => clearStoryPopup(markStepDone(x, id)), s);

describe('tester reset day never touches the story', () => {
  it('starting a new day (tester) keeps the line index and the unlocked history', () => {
    let s = allSteps(createInitialState('2026-12-04'));
    expect(s.story.line).toBe(7);
    const before = storyLog(s);
    s = rollover(s, '2026-12-04', true);
    expect(s.story.line).toBe(7);
    expect(s.story.dates.slice(0, 7)).toEqual(Array(7).fill('2026-12-04'));
    expect(storyLog(s).scenes).toEqual(before.scenes);
    // A second test run carries on into the next scene; the first scene stays in the log.
    s = allSteps(s);
    expect(s.story.line).toBe(14);
    const log = storyLog(s);
    expect(log.scenes[0].scene.id).toBe(STORY[0].id);
    expect(log.scenes[0].lines.map((l) => l.text)).toEqual(STORY[0].lines);
    expect(log.scenes[1].lines).toHaveLength(14 - STORY[0].lines.length);
  });

  it('rewinding the story is a separate tester action', () => {
    let s = allSteps(createInitialState('2026-12-04'));
    s = rewindStory(s);
    expect(s.story).toMatchObject({ line: 0, seen: 0, endSeen: false, dates: [], path: ['s1'], choices: [] });
    expect(storyLog(s).scenes).toHaveLength(0);
  });

  it('undo takes a line back and redo stamps it again', () => {
    let s = markStepDone(createInitialState('2026-12-04'), 'elixir');
    expect(s.story.dates[0]).toBe('2026-12-04');
    s = rollover(s, '2026-12-05');
    s = markStepDone(s, 'elixir');
    expect(s.story.dates.slice(0, 2)).toEqual(['2026-12-04', '2026-12-05']);
  });
});

describe('Story tab log', () => {
  it('lists unlocked lines by scene with dates and only counts locked lines', () => {
    let s = createInitialState('2026-12-03');
    s = markStepDone(s, 'elixir');
    s = markStepDone(s, 'movement');
    const log = storyLog(s);
    expect(log.unlocked).toBe(2);
    expect(log.scenes).toHaveLength(1);
    expect(log.scenes[0].lines).toEqual([
      { index: 0, text: STORY[0].lines[0], date: '2026-12-03' },
      { index: 1, text: STORY[0].lines[1], date: '2026-12-03' },
    ]);
    expect(log.scenes[0].scene.sample).toBe(true);
    expect(log.scenes[0].lockedInScene).toBe(STORY[0].lines.length - 2);
    expect(log.locked).toBe(storyLength() - 2);
    expect(log.lockedLater).toBe(storyLength() - STORY[0].lines.length);
    // No locked text leaks into the log.
    const shown = JSON.stringify(log.scenes.map((g) => g.lines));
    expect(shown).not.toContain(STORY[0].lines[2]);
  });

  it('an empty story counts every line as locked and shows no scenes', () => {
    const log = storyLog(createInitialState('2026-12-03'));
    expect(log.scenes).toHaveLength(0);
    expect(log.lockedLater).toBe(storyLength());
  });
});

describe('repairing the story on load', () => {
  it('rebuilds unlock dates for older saves from envelopes and today', () => {
    let s = allSteps(createInitialState('2026-12-02'));
    s = endDay(s);
    s = rollover(s, '2026-12-03');
    s = markStepDone(s, 'elixir');
    const old = { ...s, story: { ...s.story, dates: [] as string[] } };
    const fixed = repairStory(old);
    expect(fixed.story.dates.slice(0, 7)).toEqual(Array(7).fill('2026-12-02'));
    expect(fixed.story.dates[7]).toBe('2026-12-03');
  });

  it('unknown dates show as earlier, never invented', () => {
    let s = createInitialState('2026-12-05');
    s = { ...s, story: { ...s.story, line: 3, seen: 3, dates: [] }, day: { ...s.day, storyAtStart: 3 } };
    expect(repairStory(s).story.dates).toEqual(['', '', '']);
  });

  it('puts a rewound line index back to the furthest ended day', () => {
    let s = allSteps(createInitialState('2026-12-02'));
    s = endDay(s);
    s = rollover(s, '2026-12-03');
    const broken = { ...s, story: { ...s.story, line: 0, seen: 0, dates: [] }, day: { ...s.day, storyAtStart: 0 } };
    const fixed = repairStory(broken);
    expect(fixed.story.line).toBe(7);
    expect(fixed.day.storyAtStart).toBe(7);
    expect(storyLog(fixed).scenes[0].lines).toHaveLength(7);
  });

  it('leaves a healthy save untouched', () => {
    const s = allSteps(createInitialState('2026-12-02'));
    expect(repairStory(s)).toBe(s);
  });
});
