// Morning character visit + daily story, now a choose-your-own-adventure.
// The story is a path of node ids (src/core/branches.ts). story.line counts the lines unlocked along that path.
// Each finished step of the 7 M's unlocks the next line. A short day just pauses the story.
// At a fork, one choice a day is offered (popup after the first finished step once it is due, or from the Story tab).
// A missed day just waits: a choice is never auto-picked or stacked. Reset day never touches the story.
import content from '../data/sampleContent.json';
import { STEP_IDS, type GameState, type StepId, type StoryChoice } from './types';
import { branchGraph, isChoiceNode, isLinearNode, nodeById, readyAfter, type BranchNode } from './branches';

export interface StoryCharacter { name: string; shape: 'round' | 'hat' | 'bun' | 'wings'; color: string; sample: boolean; about: string }
export interface StoryScene {
  id: string;
  sample: boolean;
  character: string;
  /** Short scene name, shown when a new scene starts */
  title: string;
  lines: string[];
  /** flavours today's Spell of the Day; {tool} becomes today's suggested tool */
  spellLine: string;
  /** one optional daily side quest from the visit (or null) */
  sideQuest: string | null;
  /** leftover flavour from older letters; new evenings use a recap instead of this line */
  eveningLine: string;
}

export interface StoryBeat {
  index: number;
  sceneIndex: number;
  scene: StoryScene;
  nodeId: string;
  local: number;
  text: string;
  firstOfScene: boolean;
}

export const CHARACTERS = content.characters as Record<string, StoryCharacter>;
/** The original sample scenes. s1 and s2 are the shared opening of the branch graph; s3 to s5 are branch nodes. */
export const STORY = content.story as StoryScene[];

/** Small optional reward for doing the daily visit side quest. */
export const SIDE_QUEST_JOULES = 3;
/** Story side quests (opened by a choice) quietly expire after this many days. */
export const STORY_SIDE_QUEST_DAYS = 3;
/** At most this many story side quest cards show on Today. */
export const STORY_SIDE_QUEST_MAX = 2;
/** The undo toast after picking a choice lasts this long; after that the choice is locked. */
export const CHOICE_UNDO_MS = 5000;

const dateOf = (dayKey: string) => dayKey.split('~')[0];

export function sceneOfNode(n: BranchNode): StoryScene {
  return { id: n.id, sample: n.sample, character: n.character, title: n.title, lines: n.lines, spellLine: n.spellLine, sideQuest: n.sideQuest, eveningLine: n.eveningLine };
}

/** Follow nodes that just carry on (one next) while the line count has reached their end. */
function extendPath(path: string[], line: number): string[] {
  const out = [...path];
  let cap = out.reduce((n, id) => n + (nodeById(id)?.lines.length ?? 0), 0);
  for (let guard = 0; guard < 200; guard++) {
    const cur = nodeById(out[out.length - 1]);
    if (!isLinearNode(cur) || line < cap) break;
    const next = nodeById(cur!.choices[0].next) ? cur!.choices[0].next : readyAfter(cur!.id);
    if (!nodeById(next) || out.includes(next)) break;
    out.push(next);
    cap += nodeById(next)!.lines.length;
  }
  return out;
}

export const initialPath = (): string[] => extendPath([branchGraph().start], 0);

export function newStory(run = 0): GameState['story'] {
  return { line: 0, seen: 0, endSeen: false, dates: [], path: initialPath(), choices: [], lean: [], sideQuests: [], endings: [], run, offeredOn: '' };
}

const pathOf = (s?: GameState): string[] => {
  const p = s?.story.path;
  return p && p.length ? p : initialPath();
};

/** Beats along the path walked so far (plus the next node when the current one carries straight on). */
export const storyBeats = (s?: GameState): StoryBeat[] => {
  const out: StoryBeat[] = [];
  let prevTitle = '';
  pathOf(s).forEach((id, sceneIndex) => {
    const n = nodeById(id);
    if (!n) return;
    const scene = sceneOfNode(n);
    n.lines.forEach((text, local) => {
      out.push({ index: out.length, sceneIndex, scene, nodeId: id, local, text, firstOfScene: local === 0 && n.title !== prevTitle });
    });
    prevTitle = n.title;
  });
  return out;
};

/** Lines available on the current path (the line index can't go past this until a choice is made). */
export const storyLength = (s?: GameState) => pathOf(s).reduce((n, id) => n + (nodeById(id)?.lines.length ?? 0), 0);

export const beatAt = (index: number, s?: GameState): StoryBeat | undefined => storyBeats(s)[index];

export const currentNode = (s: GameState): BranchNode | undefined => nodeById(pathOf(s)[pathOf(s).length - 1]);

/** How many of the 7 M's are finished today. */
export const stepsDoneToday = (s: GameState) => STEP_IDS.filter((id) => s.day.steps[id].status === 'done').length;

/** Today's scene: the node of the next unread line, or the current node once its lines are all read. */
export function todayScene(s: GameState): StoryScene {
  const beats = storyBeats(s);
  const cur = currentNode(s);
  if (beats.length === 0) return cur ? sceneOfNode(cur) : STORY[0];
  if (s.story.line <= 0) return beats[0].scene;
  if (s.story.line >= beats.length) return beats[beats.length - 1].scene;
  return beats[s.story.line].scene;
}

/** An ending was reached and every line of it is unlocked. */
export const storyFinished = (s: GameState) => !!currentNode(s)?.ending && s.story.line >= storyLength(s);
/** Kept for older callers: the story has nothing more to show (an ending was read). */
export const storyRanOut = storyFinished;

/** A fork is waiting: every line so far is read and the current node offers two choices. */
export const choiceDue = (s: GameState) => isChoiceNode(currentNode(s)) && s.story.line >= storyLength(s);
/** One choice a day: a fork that is due can be picked today unless a choice was already made today. */
export const choiceMadeToday = (s: GameState) => s.story.choices.some((c) => c.on === dateOf(s.day.dayKey));
export const choiceAvailable = (s: GameState) => choiceDue(s) && !choiceMadeToday(s);

/** Unlocked beats in a node (the ones the Today card can show). */
export function linesReadInScene(s: GameState, sceneId: string): string[] {
  return storyBeats(s).filter((b) => b.scene.id === sceneId && b.index < s.story.line).map((b) => b.text);
}

/** How many of the current scene's lines are already unlocked. */
export function linesUnlocked(s: GameState): number {
  return linesReadInScene(s, todayScene(s).id).length;
}

/** True when there is still a story line (or the ending note) a step can reveal. */
export function hasMoreStory(s: GameState): boolean {
  return s.story.line < storyLength(s) || !s.story.endSeen;
}

/** A day counts as played if any step or tool was done. */
export const dayPlayed = (s: GameState) => stepsDoneToday(s) > 0 || s.day.toolsDone.length > 0;

export const fillTool = (line: string, toolName: string) => line.replace(/\{tool\}/g, toolName ? `‘${toolName}’` : 'one tool from your Toolbox');

/** The visit shows once the day has started (her "My day" start time, or 08:00 if not set). */
export function visitOpen(now: { hour: number; minute: number }, dayStart: string | null): boolean {
  const [h, m] = (dayStart || '08:00').split(':').map(Number);
  return now.hour * 60 + now.minute >= h * 60 + (m || 0);
}

export function markVisitSeen(s: GameState): GameState {
  if (s.day.visit.seen) return s;
  return { ...s, day: { ...s.day, visit: { ...s.day.visit, seen: true } } };
}

export function setSideQuest(s: GameState, status: 'none' | 'accepted' | 'done'): GameState {
  if (s.day.ended || !todayScene(s).sideQuest) return s;
  return { ...s, day: { ...s.day, visit: { ...s.day.visit, sideQuest: status } } };
}

export function clearStoryPopup(s: GameState): GameState {
  if (s.day.storyPopup == null) return s;
  return { ...s, day: { ...s.day, storyPopup: null } };
}

export function dismissChoicePrompt(s: GameState): GameState {
  if (!s.day.choicePrompt) return s;
  return { ...s, day: { ...s.day, choicePrompt: false } };
}

const oldMilestones = [2, 4, 7];

/** Old milestone model: morning showed line 1, then more at 2/4/7 steps done today. */
function oldLinesUnlocked(done: number, sceneLen: number): number {
  return Math.min(sceneLen, 1 + oldMilestones.filter((m) => done >= m).length);
}

function doneInDay(day: { steps?: Partial<Record<StepId, { status?: string }>> } | undefined): number {
  if (!day?.steps) return 0;
  return STEP_IDS.filter((id) => day.steps?.[id]?.status === 'done').length;
}

function cleanDates(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : ''));
}

/**
 * Walk the old straight story (s1, s2, s3, s4, s5) through the branch graph for a save made before branches.
 * The shared opening (s1, s2) keeps the same lines, so a reader in s2 stays on the same line.
 * Past a fork, only the branch that matches the old next scene is followed (recorded as migrated); otherwise it stops at the fork.
 */
function pathFromOldLine(line: number): { path: string[]; choices: StoryChoice[]; cap: number } {
  const oldOrder = STORY.map((sc) => sc.id);
  const path = [branchGraph().start];
  const choices: StoryChoice[] = [];
  let cap = nodeById(path[0])?.lines.length ?? 0;
  for (let guard = 0; guard < 200 && line >= cap; guard++) {
    const cur = nodeById(path[path.length - 1]);
    if (!cur || cur.ending) break;
    let next: string | undefined;
    if (cur.choices.length === 1) next = cur.choices[0].next;
    else {
      const oldNext = oldOrder[oldOrder.indexOf(cur.id) + 1];
      const idx = cur.choices.findIndex((c) => c.next === oldNext);
      if (idx < 0 || line <= cap) break;
      next = cur.choices[idx].next;
      choices.push({ node: cur.id, pick: idx === 0 ? 'A' : 'B', on: '', at: 0, startBefore: 0, migrated: true });
    }
    if (!nodeById(next) || path.includes(next!)) break;
    path.push(next!);
    cap += nodeById(next)!.lines.length;
  }
  return { path, choices, cap };
}

/** Keep known ids; a missing current node falls back to the nearest Ready node after the last known one. */
function normalizePath(raw: unknown, choices: StoryChoice[]): string[] {
  const ids = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  if (!ids.length) return [];
  const known = ids.filter((id) => nodeById(id));
  const last = ids[ids.length - 1];
  if (nodeById(last)) return known;
  // The current node is gone: use the choice made at the last known node, else its first Ready next node.
  const prev = known[known.length - 1];
  if (!prev) return [branchGraph().start];
  const made = [...choices].reverse().find((c) => c.node === prev);
  const pickIdx = made ? (made.pick === 'A' ? 0 : 1) : -1;
  const target = pickIdx >= 0 ? nodeById(prev)?.choices[pickIdx]?.next : undefined;
  const fallback = target && nodeById(target) ? target : readyAfter(prev);
  return known.includes(fallback) ? known : [...known, fallback];
}

function cleanChoices(raw: unknown): StoryChoice[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c) => c && typeof c === 'object' && typeof (c as StoryChoice).node === 'string' && ((c as StoryChoice).pick === 'A' || (c as StoryChoice).pick === 'B'))
    .map((c) => {
      const x = c as StoryChoice;
      return { node: x.node, pick: x.pick, on: typeof x.on === 'string' ? x.on : '', at: Number(x.at) || 0, startBefore: Number(x.startBefore) || 0, ...(x.migrated ? { migrated: true } : {}) };
    });
}

/**
 * Turn any older save into the branch story. Line-index saves keep their line, seen and dates.
 * Chapter saves (before the line index) count previous scenes as read, plus today's old visible lines.
 */
export function migrateStory(
  raw: unknown,
  day?: { steps?: Partial<Record<StepId, { status?: string }>> },
): GameState['story'] {
  const data = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : undefined;
  let line = 0;
  let seen = 0;
  let endSeen = false;
  let dates: string[] = [];
  if (data && typeof data.line === 'number' && Number.isFinite(data.line)) {
    line = Math.max(0, Math.floor(data.line));
    seen = typeof data.seen === 'number' && Number.isFinite(data.seen) ? Math.max(0, Math.floor(data.seen)) : line;
    endSeen = data.endSeen === true;
    dates = cleanDates(data.dates);
  } else if (data && typeof data.chapter === 'number' && Number.isFinite(data.chapter)) {
    const chapter = Math.max(0, Math.floor(data.chapter));
    const before = STORY.slice(0, Math.min(chapter, STORY.length)).reduce((n, sc) => n + sc.lines.length, 0);
    const current = STORY[Math.min(chapter, STORY.length - 1)] ?? STORY[0];
    const inScene = chapter >= STORY.length ? 0 : oldLinesUnlocked(doneInDay(day), current.lines.length);
    line = before + inScene;
    seen = line;
  } else {
    return newStory();
  }
  let choices = cleanChoices(data.choices);
  let path = normalizePath(data.path, choices);
  if (!path.length) {
    const old = pathFromOldLine(line);
    path = old.path;
    choices = old.choices;
  }
  path = extendPath(path, line);
  const cap = path.reduce((n, id) => n + (nodeById(id)?.lines.length ?? 0), 0);
  line = Math.min(line, cap);
  path = extendPath(path, line);
  const lean = Array.isArray(data.lean) ? data.lean.filter((x): x is string => typeof x === 'string') : [];
  const sideQuests = Array.isArray(data.sideQuests)
    ? (data.sideQuests as GameState['story']['sideQuests']).filter((q) => q && typeof q.node === 'string' && (q.pick === 'A' || q.pick === 'B') && typeof q.openedOn === 'string')
      .map((q) => ({ node: q.node, pick: q.pick, openedOn: q.openedOn, doneOn: typeof q.doneOn === 'string' ? q.doneOn : null }))
    : [];
  const endings = Array.isArray(data.endings)
    ? (data.endings as GameState['story']['endings']).filter((e) => e && (e.ending === 'A' || e.ending === 'B')).map((e) => ({ ending: e.ending, on: String(e.on ?? '') }))
    : [];
  const run = typeof data.run === 'number' && Number.isFinite(data.run) ? data.run : 0;
  const offeredOn = typeof data.offeredOn === 'string' ? data.offeredOn : '';
  return { line, seen: Math.max(seen, line), endSeen: endSeen && !!nodeById(path[path.length - 1])?.ending, dates, path, choices, lean, sideQuests, endings, run, offeredOn };
}

export function storyAtStartOf(s: GameState): number {
  const n = s.day.storyAtStart;
  if (typeof n === 'number' && Number.isFinite(n)) return n;
  return Math.max(0, s.story.line - stepsDoneToday(s));
}

/**
 * Keep the line index in lockstep with how many of the 7 M's are done today.
 * A new line becomes a popup unless that line (or the end note) was already shown; undo takes the line back.
 * At a fork the line waits; the first finished step once a choice is due queues the choice popup (once a day).
 */
export function applyStoryProgress(s: GameState, prev: GameState = s): GameState {
  const done = stepsDoneToday(s);
  const undone = done < stepsDoneToday(prev);
  const start = storyAtStartOf(s);
  const path = extendPath(pathOf(s), Math.max(0, start + done));
  const withPath = path.length === pathOf(s).length ? s : { ...s, story: { ...s.story, path } };
  const total = storyLength(withPath);
  const expected = Math.max(0, Math.min(total, start + done));
  const prevLine = s.story.line;
  let seen = s.story.seen;
  let endSeen = s.story.endSeen;
  let popup: GameState['day']['storyPopup'] = s.day.storyPopup;

  if (expected > prevLine) {
    const newest = expected - 1;
    if (newest >= seen) {
      popup = newest;
      seen = expected;
    } else {
      popup = null;
    }
  } else if (expected < prevLine || undone) {
    popup = null;
  } else if (!undone && expected === total && prevLine === total && start + done > total && !endSeen && nodeById(path[path.length - 1])?.ending) {
    // A step was finished after the ending's last line: say this path has ended, once.
    popup = 'end';
    endSeen = true;
  }

  let dates = s.story.dates ?? [];
  if (expected > prevLine) {
    // Remember the day each new line was unlocked (Story tab). A line taken back by undo gets today's date again when redone.
    dates = [...dates];
    const today = dateOf(s.day.dayKey);
    for (let i = prevLine; i < expected; i++) dates[i] = today;
    for (let i = 0; i < dates.length; i++) if (typeof dates[i] !== 'string') dates[i] = '';
  }
  const story = { ...s.story, path: extendPath(path, expected), line: expected, seen, endSeen, dates };
  let day = { ...s.day, storyAtStart: start, storyPopup: popup };
  // Offer the choice once a day (by date, so a tester new day doesn't re-offer it), after a finished step, when one is due.
  const today = dateOf(s.day.dayKey);
  if (!undone && done > stepsDoneToday(prev) && story.offeredOn !== today && choiceAvailable({ ...s, story, day })) {
    day = { ...day, choicePrompt: true };
    story.offeredOn = today;
  }
  const same = story.line === s.story.line && story.seen === s.story.seen && story.endSeen === s.story.endSeen && story.path.length === pathOf(s).length
    && popup === s.day.storyPopup && day.choicePrompt === s.day.choicePrompt && start === s.day.storyAtStart && story.offeredOn === s.story.offeredOn;
  if (same) return s;
  return { ...s, story, day };
}

/** Pick A or B at a due fork. Opens the choice's side quest and leans quests until the next choice. */
export function pickChoice(s: GameState, pick: 'A' | 'B', now = Date.now()): GameState {
  if (!choiceAvailable(s)) return s;
  const node = currentNode(s)!;
  const choice = node.choices[pick === 'A' ? 0 : 1];
  if (!choice || !nodeById(choice.next)) return s;
  const today = dateOf(s.day.dayKey);
  const startBefore = storyAtStartOf(s);
  const path = extendPath([...pathOf(s), choice.next], s.story.line);
  const sideQuests = choice.sideQuest ? [...s.story.sideQuests, { node: node.id, pick, openedOn: today, doneOn: null }] : s.story.sideQuests;
  return {
    ...s,
    story: { ...s.story, path, choices: [...s.story.choices, { node: node.id, pick, on: today, at: now, startBefore }], lean: [...choice.tags], sideQuests, offeredOn: today },
    // Steps finished while the fork was waiting don't flood the new branch: the next finished step unlocks its first line.
    day: { ...s.day, storyAtStart: s.story.line - stepsDoneToday(s), choicePrompt: false },
  };
}

/** Undo for the toast right after picking. Locked once CHOICE_UNDO_MS has passed. */
export function undoLastChoice(s: GameState, now = Date.now()): GameState {
  const last = s.story.choices[s.story.choices.length - 1];
  if (!last || last.migrated || now - last.at > CHOICE_UNDO_MS + 250) return s;
  const idx = pathOf(s).lastIndexOf(last.node);
  if (idx < 0) return s;
  const path = pathOf(s).slice(0, idx + 1);
  const choices = s.story.choices.slice(0, -1);
  const prevChoice = choices[choices.length - 1];
  const prevTags = prevChoice ? nodeById(prevChoice.node)?.choices[prevChoice.pick === 'A' ? 0 : 1]?.tags ?? [] : [];
  const sideQuests = s.story.sideQuests.filter((q) => !(q.node === last.node && q.pick === last.pick && q.doneOn == null));
  const cap = path.reduce((n, id) => n + (nodeById(id)?.lines.length ?? 0), 0);
  return {
    ...s,
    story: { ...s.story, path, choices, lean: [...prevTags], sideQuests, line: Math.min(s.story.line, cap) },
    day: { ...s.day, storyAtStart: last.startBefore, choicePrompt: false },
  };
}

/** After an ending: start the same story again from the top and choose differently. */
export function startStoryOver(s: GameState, today = dateOf(s.day.dayKey)): GameState {
  const node = currentNode(s);
  if (!storyFinished(s) || !node?.ending) return s;
  const fresh = newStory((s.story.run ?? 0) + 1);
  return {
    ...s,
    story: { ...fresh, endings: [...s.story.endings, { ending: node.ending, on: today }] },
    day: { ...s.day, storyAtStart: -stepsDoneToday(s), storyPopup: null, choicePrompt: false },
  };
}

const daysBetween = (a: string, b: string) => {
  const t = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
  return Math.round((t(b) - t(a)) / 86_400_000);
};

export interface OpenSideQuest {
  node: string;
  pick: 'A' | 'B';
  text: string;
  openedOn: string;
  daysLeft: number;
  /** set once added to a day: the plan id and its date */
  planId: string | null;
  plannedFor: string | null;
}

/**
 * Story side quests still open today. Unfinished ones quietly expire after STORY_SIDE_QUEST_DAYS days, except one
 * added to a day: it stays at least through the day it was added to, then expires quietly if still not done.
 */
export function openSideQuests(s: GameState, today = dateOf(s.day.dayKey)): OpenSideQuest[] {
  const out: OpenSideQuest[] = [];
  const plans = Array.isArray(s.plannedQuests) ? s.plannedQuests : [];
  for (const q of s.story.sideQuests) {
    if (q.doneOn) continue;
    const age = daysBetween(q.openedOn, today);
    const plan = plans.find((p) => p.source === 'story' && p.ref === `${q.node}:${q.pick}` && p.forDate >= today);
    const lastDay = Math.max(STORY_SIDE_QUEST_DAYS - 1, plan ? daysBetween(q.openedOn, plan.forDate) : 0);
    if (age < 0 || age > lastDay) continue;
    const text = nodeById(q.node)?.choices[q.pick === 'A' ? 0 : 1]?.sideQuest;
    if (!text) continue;
    out.push({ node: q.node, pick: q.pick, text, openedOn: q.openedOn, daysLeft: lastDay - age + 1, planId: plan?.id ?? null, plannedFor: plan?.forDate ?? null });
  }
  return out.sort((a, b) => a.openedOn.localeCompare(b.openedOn));
}

/** The cards Today shows: at most STORY_SIDE_QUEST_MAX. */
export const todaySideQuests = (s: GameState) => openSideQuests(s).slice(0, STORY_SIDE_QUEST_MAX);

/** Finish a story side quest: its bonus line unlocks in the Story tab. */
export function finishStorySideQuest(s: GameState, node: string, pick: 'A' | 'B'): GameState {
  if (!openSideQuests(s).some((q) => q.node === node && q.pick === pick)) return s;
  const today = dateOf(s.day.dayKey);
  return { ...s, story: { ...s.story, sideQuests: s.story.sideQuests.map((q) => (q.node === node && q.pick === pick && !q.doneOn ? { ...q, doneOn: today } : q)) } };
}

/** Recap of lines unlocked during a day, plus whether the story still has unread lines. Does not reveal the next line. */
export function eveningRecap(from: number, to: number, s?: GameState): { beats: StoryBeat[]; more: boolean; ended: boolean; empty: boolean } {
  const total = storyLength(s);
  const lo = Math.max(0, from);
  const hi = Math.max(lo, Math.min(total, to));
  const ended = s ? storyFinished(s) && hi >= total : false;
  return {
    beats: storyBeats(s).slice(lo, hi),
    more: !ended,
    ended,
    empty: hi <= lo,
  };
}

/**
 * Repair the story on load. Ended days of this read-through are saved in envelopes (storyFrom..storyTo)
 * and can never be undone, so the line index is never lower than the furthest one. Missing unlock dates
 * are rebuilt from those envelopes and from today's start point; anything older stays '' (shown as "earlier").
 */
export function repairStory(s: GameState): GameState {
  const run = s.story.run ?? 0;
  const mine = s.envelopes.filter((e) => (e.storyRun ?? 0) === run);
  let path = pathOf(s);
  const total = storyLength(s);
  let furthest = 0;
  for (const e of mine) if (typeof e.storyTo === 'number' && Number.isFinite(e.storyTo)) furthest = Math.max(furthest, e.storyTo);
  furthest = Math.min(total, furthest);
  let { line, seen } = s.story;
  let day = s.day;
  if (line < furthest) {
    const doneToday = stepsDoneToday(s);
    line = Math.min(total, furthest + doneToday);
    seen = Math.max(seen, line);
    day = { ...day, storyAtStart: furthest };
  }
  path = extendPath(path, line);
  const dates = [...(s.story.dates ?? [])];
  const fill = (from: number, to: number, date: string) => {
    for (let i = Math.max(0, from); i < Math.min(line, to); i++) if (!dates[i]) dates[i] = date;
  };
  for (const e of mine) {
    if (typeof e.storyFrom === 'number' && typeof e.storyTo === 'number') fill(e.storyFrom, e.storyTo, dateOf(e.dayKey));
  }
  fill(storyAtStartOf({ ...s, day }), line, dateOf(day.dayKey));
  for (let i = 0; i < line; i++) if (typeof dates[i] !== 'string') dates[i] = '';
  const sameDates = dates.length === (s.story.dates ?? []).length && dates.every((d, i) => d === s.story.dates?.[i]);
  if (line === s.story.line && seen === s.story.seen && day === s.day && sameDates && path.length === (s.story.path?.length ?? 0)) return s;
  return { ...s, day, story: { ...s.story, path, line, seen, dates } };
}

/** Tester only: put the story back to the first line. Kept apart from "start a new day", which never touches the story. */
export function rewindStory(s: GameState): GameState {
  return { ...s, story: { ...newStory((s.story.run ?? 0) + 1), endings: s.story.endings }, day: { ...s.day, storyAtStart: 0, storyPopup: null, choicePrompt: false } };
}

export interface StoryLogLine { index: number; text: string; date: string }
export interface StoryLogScene {
  nodeId: string;
  scene: StoryScene;
  character: StoryCharacter | undefined;
  lines: StoryLogLine[];
  lockedInScene: number;
  /** the choice made at the end of this node, if any (only the label of the path taken) */
  chose: string | null;
  /** a fork was passed here: the other path is only mentioned, never named */
  otherPath: boolean;
  bonus: { text: string; date: string } | null;
}

/** Everything unlocked so far along the path taken, grouped by node, with forks and side quest bonus lines. */
export function storyLog(s: GameState): {
  scenes: StoryLogScene[]; unlocked: number; locked: number; lockedLater: number; ranOut: boolean;
  choiceDue: boolean; choiceToday: boolean; finished: boolean; ending: 'A' | 'B' | null; endings: GameState['story']['endings'];
} {
  const beats = storyBeats(s);
  const line = Math.max(0, Math.min(beats.length, s.story.line));
  const scenes: StoryLogScene[] = [];
  for (const b of beats.slice(0, line)) {
    let group = scenes[scenes.length - 1];
    if (!group || group.nodeId !== b.nodeId) {
      group = { nodeId: b.nodeId, scene: b.scene, character: CHARACTERS[b.scene.character], lines: [], lockedInScene: 0, chose: null, otherPath: false, bonus: null };
      scenes.push(group);
    }
    group.lines.push({ index: b.index, text: b.text, date: s.story.dates?.[b.index] || '' });
  }
  for (const g of scenes) {
    const n = nodeById(g.nodeId);
    const made = [...s.story.choices].reverse().find((c) => c.node === g.nodeId);
    if (n && made && isChoiceNode(n)) {
      g.chose = n.choices[made.pick === 'A' ? 0 : 1]?.label || null;
      g.otherPath = true;
    }
    const bonusDone = s.story.sideQuests.find((q) => q.node === g.nodeId && q.doneOn);
    if (n?.bonusLine && bonusDone) g.bonus = { text: n.bonusLine, date: bonusDone.doneOn! };
  }
  const last = scenes[scenes.length - 1];
  if (last) last.lockedInScene = last.scene.lines.length - last.lines.length;
  const locked = beats.length - line;
  const finished = storyFinished(s);
  return {
    scenes, unlocked: line, locked, lockedLater: locked - (last?.lockedInScene ?? 0), ranOut: finished,
    choiceDue: choiceDue(s), choiceToday: choiceAvailable(s), finished, ending: finished ? currentNode(s)?.ending ?? null : null, endings: s.story.endings,
  };
}
