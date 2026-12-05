import { afterEach, describe, expect, it } from 'vitest';
import {
  STEP_IDS, STORY, CHOICE_UNDO_MS, choiceAvailable, choiceDue, clearStoryPopup, createInitialState, currentNode, finishStorySideQuest, markStepDone,
  migrateStory, nodeById, openSideQuests, pickChoice, pickSuggestion, rollover, startStoryOver, storyFinished, storyLength, storyLog, swapGraphForTests,
  todayScene, todaySideQuests, undoLastChoice, branchGraph, leanedTools, TOOLS, type BranchGraph, type GameState,
} from '.';

const D = '2026-12-05';
const steps = (s: GameState, n = 7) => STEP_IDS.slice(0, n).reduce((x, id) => clearStoryPopup(markStepDone(x, id)), s);
const L1 = STORY[0].lines.length;
const L2 = STORY[1].lines.length;
/** A save sitting at the end of s2 (the first fork) today. */
const atFirstFork = (date = D) => {
  const s = createInitialState(date);
  const line = L1 + L2;
  return { ...s, story: { ...s.story, path: ['s1', 's2'], line, seen: line, dates: Array(line).fill('2026-12-04') }, day: { ...s.day, storyAtStart: line } };
};

let restore: (() => void) | null = null;
afterEach(() => { restore?.(); restore = null; });

describe('branch graph (sample)', () => {
  it('keeps s1 and s2 as the shared opening with their lines, characters and spell lines unchanged', () => {
    for (const i of [0, 1]) {
      const sc = STORY[i];
      const n = nodeById(sc.id)!;
      expect(n.lines).toEqual(sc.lines);
      expect(n.character).toBe(sc.character);
      expect(n.title).toBe(sc.title);
      expect(n.spellLine).toBe(sc.spellLine);
      expect(n.sideQuest).toBe(sc.sideQuest);
      expect(n.eveningLine).toBe(sc.eveningLine);
      expect(n.sample).toBe(true);
    }
    expect(branchGraph().start).toBe('s1');
    expect(nodeById('s1')!.choices).toHaveLength(1);
    expect(nodeById('s2')!.choices).toHaveLength(2);
    expect(branchGraph().nodes.every((n) => n.sample)).toBe(true);
    expect(branchGraph().nodes.filter((n) => n.ending).map((n) => n.ending).sort()).toEqual(['A', 'B']);
  });
});

describe("migrating Katja's save (she is in s2, the record shop)", () => {
  it('a line-index save in s2 keeps the same line, lines and dates, and stays in s2', () => {
    const line = L1 + 5;
    const dates = [...Array(7).fill('2026-12-03'), ...Array(line - 7).fill('2026-12-04')];
    const story = migrateStory({ line, seen: line, endSeen: false, dates });
    expect(story.path).toEqual(['s1', 's2']);
    expect(story.line).toBe(line);
    expect(story.seen).toBe(line);
    expect(story.dates).toEqual(dates);
    expect(story.choices).toEqual([]);
    let s = createInitialState(D);
    s = { ...s, story, day: { ...s.day, storyAtStart: line } };
    expect(todayScene(s).id).toBe('s2');
    expect(todayScene(s).character).toBe('ambrose');
    const log = storyLog(s);
    expect(log.scenes.map((g) => g.nodeId)).toEqual(['s1', 's2']);
    expect(log.scenes[0].lines.map((l) => l.text)).toEqual(STORY[0].lines);
    expect(log.scenes[1].lines.map((l) => l.text)).toEqual(STORY[1].lines.slice(0, 5));
    expect(log.scenes[1].lines.map((l) => l.date)).toEqual(Array(5).fill('2026-12-04'));
    // The next step unlocks s2's next line, same as before branches.
    s = markStepDone(s, 'elixir');
    expect(s.story.line).toBe(line + 1);
    expect(s.day.storyPopup).toBe(line);
  });

  it('exactly at the end of s2 the first choice is waiting, not picked for her', () => {
    const story = migrateStory({ line: L1 + L2, seen: L1 + L2, endSeen: false, dates: [] });
    expect(story.path).toEqual(['s1', 's2']);
    expect(story.choices).toEqual([]);
  });
});

describe('choices', () => {
  it('at a fork, steps do not unlock lines and the choice popup is queued after the first finished step, once a day', () => {
    let s = atFirstFork();
    expect(choiceDue(s)).toBe(true);
    expect(s.day.choicePrompt).toBe(false);
    s = markStepDone(s, 'elixir');
    expect(s.story.line).toBe(L1 + L2);
    expect(s.day.choicePrompt).toBe(true);
    s = { ...s, day: { ...s.day, choicePrompt: false } }; // "Not now"
    s = markStepDone(s, 'movement');
    expect(s.day.choicePrompt).toBe(false);
    // Tester new day on the same date does not re-offer the popup.
    s = rollover(s, D, true);
    s = markStepDone(s, 'elixir');
    expect(s.day.choicePrompt).toBe(false);
    expect(choiceAvailable(s)).toBe(true); // still reachable from the Story tab
  });

  it('a missed day just waits: nothing is auto-picked or stacked', () => {
    let s = atFirstFork('2026-12-01');
    s = rollover(s, '2026-12-05');
    expect(s.story.choices).toEqual([]);
    expect(currentNode(s)!.id).toBe('s2');
    s = markStepDone(s, 'elixir');
    expect(s.day.choicePrompt).toBe(true);
  });

  it('picking follows the branch, leans quests, opens the side quest, and the next step unlocks the first line of the branch', () => {
    let s = steps(atFirstFork(), 3);
    s = pickChoice(s, 'A', 1000);
    expect(s.story.path).toEqual(['s1', 's2', 's3']);
    expect(s.story.choices).toMatchObject([{ node: 's2', pick: 'A', on: D }]);
    expect(s.story.lean).toEqual(nodeById('s2')!.choices[0].tags);
    expect(openSideQuests(s).map((q) => q.node)).toEqual(['s2']);
    expect(s.story.line).toBe(L1 + L2);
    s = markStepDone(s, 'spell');
    expect(s.story.line).toBe(L1 + L2 + 1);
    expect(s.day.storyPopup).toBe(L1 + L2);
    expect(todayScene(s).id).toBe('s3');
  });

  it('only one choice a day; reset day never re-offers or skips one', () => {
    let s = atFirstFork();
    s = pickChoice(s, 'B', 1000);
    expect(currentNode(s)!.id).toBe('s4');
    // Jump to the end of s4 the same day: the next fork waits for tomorrow.
    s = { ...s, story: { ...s.story, line: storyLength(s) } };
    expect(choiceDue(s)).toBe(true);
    expect(choiceAvailable(s)).toBe(false);
    expect(pickChoice(s, 'A', 2000)).toBe(s);
    s = rollover(s, D, true);
    expect(choiceAvailable(s)).toBe(false);
    s = rollover(s, '2026-12-06');
    expect(choiceAvailable(s)).toBe(true);
    expect(s.story.choices).toHaveLength(1);
  });

  it('undo works for 5 seconds after picking, then the choice is locked', () => {
    const before = atFirstFork();
    let s = pickChoice(before, 'A', 10_000);
    const undone = undoLastChoice(s, 10_000 + 3000);
    expect(undone.story.path).toEqual(['s1', 's2']);
    expect(undone.story.choices).toEqual([]);
    expect(undone.story.lean).toEqual([]);
    expect(undone.story.sideQuests).toEqual([]);
    expect(choiceAvailable(undone)).toBe(true);
    s = pickChoice(before, 'A', 10_000);
    expect(undoLastChoice(s, 10_000 + CHOICE_UNDO_MS + 1000)).toBe(s);
  });

  it('the Story tab shows the path taken and only says another path existed at a fork', () => {
    let s = pickChoice(atFirstFork(), 'A', 1);
    s = markStepDone(s, 'elixir');
    const log = storyLog(s);
    const fork = log.scenes.find((g) => g.nodeId === 's2')!;
    expect(fork.otherPath).toBe(true);
    expect(fork.chose).toBe(nodeById('s2')!.choices[0].label);
    expect(JSON.stringify(log)).not.toContain(nodeById('s4')!.lines[0]);
    expect(log.scenes.map((g) => g.nodeId)).toEqual(['s1', 's2', 's3']);
  });
});

describe('quest leaning', () => {
  it('the next day prefers quests with the chosen tags, until the next choice', () => {
    let s = createInitialState(D);
    // Open every tool so leaning has something to pick from.
    s = { ...s, tools: Object.fromEntries(Object.entries(s.tools).map(([id, t]) => [id, { ...t, unlocked: true }])) };
    const tag = TOOLS.find((t) => t.problems.length)!.problems[0];
    s = { ...s, story: { ...s.story, lean: [tag] } };
    const pick = pickSuggestion(s)!;
    expect(TOOLS.find((t) => t.id === pick)!.problems).toContain(tag);
    expect(leanedTools(s).length).toBeGreaterThan(0);
  });

  it('falls back to normal suggestions when no unlocked quest has the tag', () => {
    let s = createInitialState(D);
    s = { ...s, story: { ...s.story, lean: ['no-such-tag'] } };
    expect(leanedTools(s)).toEqual([]);
    expect(pickSuggestion(s)).toBe(pickSuggestion({ ...s, story: { ...s.story, lean: [] } }));
  });
});

describe('story side quests', () => {
  const withQuests = (dates: string[]) => {
    const s = createInitialState(D);
    return { ...s, story: { ...s.story, sideQuests: dates.map((d, i) => ({ node: ['s2', 's3', 's5'][i], pick: 'A' as const, openedOn: d, doneOn: null })) } };
  };
  it('at most 2 show on Today', () => {
    const s = withQuests(['2026-12-03', '2026-12-04', '2026-12-05']);
    expect(openSideQuests(s)).toHaveLength(3);
    expect(todaySideQuests(s)).toHaveLength(2);
  });
  it('unfinished ones quietly expire after 3 days', () => {
    const s = withQuests(['2026-12-02', '2026-12-03']);
    expect(openSideQuests(s).map((q) => q.openedOn)).toEqual(['2026-12-03']);
  });
  it('finishing one unlocks its bonus line in the Story tab', () => {
    let s = pickChoice(atFirstFork(), 'A', 1);
    s = finishStorySideQuest(s, 's2', 'A');
    expect(openSideQuests(s)).toEqual([]);
    const g = storyLog(s).scenes.find((x) => x.nodeId === 's2')!;
    expect(g.bonus).toEqual({ text: nodeById('s2')!.bonusLine, date: D });
  });
});

describe('endings', () => {
  it('after an ending, starting over goes back to the top with a fresh path and remembers the ending', () => {
    let s = createInitialState(D);
    const path = ['s1', 's2', 's3', 'p1', 's5', 'p5', 'endA'];
    s = { ...s, story: { ...s.story, path } };
    s = { ...s, story: { ...s.story, line: storyLength(s), seen: storyLength(s) } };
    expect(storyFinished(s)).toBe(true);
    expect(storyLog(s).ending).toBe('A');
    s = startStoryOver(s);
    expect(s.story.path).toEqual(['s1']);
    expect(s.story.line).toBe(0);
    expect(s.story.endings).toEqual([{ ending: 'A', on: D }]);
    expect(s.story.run).toBe(1);
    s = markStepDone(s, 'elixir');
    expect(s.story.line).toBe(1);
  });
});

describe('missing or retired nodes', () => {
  it('a Retired node someone already passed still renders', () => {
    const g = branchGraph();
    const retired: BranchGraph = { ...g, nodes: g.nodes.map((n) => (n.id === 's3' ? { ...n, status: 'Retired' as const } : n)) };
    restore = swapGraphForTests(retired);
    let s = createInitialState(D);
    s = { ...s, story: { ...s.story, path: ['s1', 's2', 's3'], line: L1 + L2 + 2 } };
    expect(storyLog(s).scenes.map((x) => x.nodeId)).toEqual(['s1', 's2', 's3']);
  });

  it('a missing current id falls back to the nearest Ready node, with no crash and no reset', () => {
    const story = migrateStory({ line: L1 + L2 + 1, seen: L1 + L2 + 1, endSeen: false, dates: [], path: ['s1', 's2', 'gone'], choices: [{ node: 's2', pick: 'B', on: D, at: 1, startBefore: 0 }] });
    expect(story.path).toEqual(['s1', 's2', 's4']);
    expect(story.line).toBe(L1 + L2 + 1);
    const lost = migrateStory({ line: 3, seen: 3, endSeen: false, dates: [], path: ['nope'] });
    expect(lost.path[0]).toBe('s1');
    expect(lost.line).toBe(3);
  });
});
