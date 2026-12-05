// Morning character visit + daily story. Scenes and characters live in src/data/sampleContent.json (SAMPLE text).
// Story progress is a single line index across every scene. Each finished step of the 7 M's unlocks the next line.
// A short day just pauses the story; the next day starts where it left off. Missed days do not skip lines.
import content from '../data/sampleContent.json';
import { STEP_IDS, type GameState, type StepId } from './types';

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
  /** one optional side quest (or null) */
  sideQuest: string | null;
  /** leftover flavour from older letters; new evenings use a recap instead of this line */
  eveningLine: string;
}

export interface StoryBeat {
  index: number;
  sceneIndex: number;
  scene: StoryScene;
  local: number;
  text: string;
  firstOfScene: boolean;
}

export const CHARACTERS = content.characters as Record<string, StoryCharacter>;
export const STORY = content.story as StoryScene[];

/** Small optional reward for doing the side quest. */
export const SIDE_QUEST_JOULES = 3;

export const storyBeats = (): StoryBeat[] => {
  const out: StoryBeat[] = [];
  STORY.forEach((scene, sceneIndex) => {
    scene.lines.forEach((text, local) => {
      out.push({ index: out.length, sceneIndex, scene, local, text, firstOfScene: local === 0 });
    });
  });
  return out;
};

export const storyLength = () => STORY.reduce((n, sc) => n + sc.lines.length, 0);

export const beatAt = (index: number): StoryBeat | undefined => storyBeats()[index];

/** How many of the 7 M's are finished today. */
export const stepsDoneToday = (s: GameState) => STEP_IDS.filter((id) => s.day.steps[id].status === 'done').length;

/** Today's scene: the scene of the next unread line, or the last scene once the story has run out. */
export function todayScene(s: GameState): StoryScene {
  const beats = storyBeats();
  if (beats.length === 0) return STORY[0];
  if (s.story.line <= 0) return STORY[0];
  if (s.story.line >= beats.length) return beats[beats.length - 1].scene;
  return beats[s.story.line].scene;
}

export const storyRanOut = (s: GameState) => s.story.line >= storyLength();

/** Unlocked beats in a scene (the ones the Today card can show). */
export function linesReadInScene(s: GameState, sceneId: string): string[] {
  return storyBeats().filter((b) => b.scene.id === sceneId && b.index < s.story.line).map((b) => b.text);
}

/** How many of the current scene's lines are already unlocked. */
export function linesUnlocked(s: GameState): number {
  return linesReadInScene(s, todayScene(s).id).length;
}

/** True when there is still a story line (or the end-of-story note) a step can reveal. */
export function hasMoreStory(s: GameState): boolean {
  return s.story.line < storyLength() || !s.story.endSeen;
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

const oldMilestones = [2, 4, 7];

/** Old milestone model: morning showed line 1, then more at 2/4/7 steps done today. */
function oldLinesUnlocked(done: number, sceneLen: number): number {
  return Math.min(sceneLen, 1 + oldMilestones.filter((m) => done >= m).length);
}

function doneInDay(day: { steps?: Partial<Record<StepId, { status?: string }>> } | undefined): number {
  if (!day?.steps) return 0;
  return STEP_IDS.filter((id) => day.steps?.[id]?.status === 'done').length;
}

/**
 * Turn an older save (chapter = days played, or missing story) into a line index.
 * Previous scenes are counted as fully read; today's old visible lines are kept so the card does not jump.
 */
export function migrateStory(
  raw: unknown,
  day?: { steps?: Partial<Record<StepId, { status?: string }>> },
): GameState['story'] {
  const data = raw && typeof raw === 'object' ? (raw as { line?: unknown; seen?: unknown; endSeen?: unknown; chapter?: unknown }) : undefined;
  const total = storyLength();
  if (data && typeof data.line === 'number' && Number.isFinite(data.line)) {
    const line = Math.max(0, Math.min(total, Math.floor(data.line)));
    const seen = typeof data.seen === 'number' && Number.isFinite(data.seen) ? Math.max(0, Math.floor(data.seen)) : line;
    return { line, seen: Math.max(seen, line), endSeen: data.endSeen === true, dates: cleanDates((data as { dates?: unknown }).dates) };
  }
  if (!data || typeof data.chapter !== 'number' || !Number.isFinite(data.chapter)) {
    return { line: 0, seen: 0, endSeen: false, dates: [] };
  }
  const chapter = Math.max(0, Math.floor(data.chapter));
  const before = STORY.slice(0, Math.min(chapter, STORY.length)).reduce((n, sc) => n + sc.lines.length, 0);
  const current = STORY[Math.min(chapter, STORY.length - 1)] ?? STORY[0];
  const inScene = chapter >= STORY.length ? 0 : oldLinesUnlocked(doneInDay(day), current.lines.length);
  const line = Math.max(0, Math.min(total, before + inScene));
  return { line, seen: line, endSeen: line >= total, dates: [] };
}

function cleanDates(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : ''));
}

export function storyAtStartOf(s: GameState): number {
  const n = s.day.storyAtStart;
  if (typeof n === 'number' && Number.isFinite(n)) return Math.max(0, n);
  return Math.max(0, s.story.line - stepsDoneToday(s));
}

/**
 * Keep the line index in lockstep with how many of the 7 M's are done today.
 * A new line becomes a popup unless that line (or the end note) was already shown; undo takes the line back.
 */
export function applyStoryProgress(s: GameState, prev: GameState = s): GameState {
  const done = stepsDoneToday(s);
  const undone = stepsDoneToday(s) < stepsDoneToday(prev);
  const total = storyLength();
  const start = storyAtStartOf(s);
  const expected = Math.min(total, start + done);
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
  } else if (!undone && expected === total && prevLine === total && start + done > total && !endSeen) {
    // A step was finished after the last line: say more story is coming, once.
    popup = 'end';
    endSeen = true;
  }

  let dates = s.story.dates ?? [];
  if (expected > prevLine) {
    // Remember the day each new line was unlocked (Story tab). A line taken back by undo gets today's date again when redone.
    dates = [...dates];
    const today = s.day.dayKey.split('~')[0];
    for (let i = prevLine; i < expected; i++) dates[i] = today;
    for (let i = 0; i < dates.length; i++) if (typeof dates[i] !== 'string') dates[i] = '';
  }
  const story = { line: expected, seen, endSeen, dates };
  if (story.line === s.story.line && story.seen === s.story.seen && story.endSeen === s.story.endSeen && popup === s.day.storyPopup) {
    return s;
  }
  return { ...s, story, day: { ...s.day, storyAtStart: start, storyPopup: popup } };
}

/** Recap of lines unlocked during a day, plus whether the story still has unread lines. Does not reveal the next line. */
export function eveningRecap(from: number, to: number): { beats: StoryBeat[]; more: boolean; ended: boolean; empty: boolean } {
  const total = storyLength();
  const lo = Math.max(0, from);
  const hi = Math.max(lo, Math.min(total, to));
  return {
    beats: storyBeats().slice(lo, hi),
    more: hi < total,
    ended: hi >= total,
    empty: hi <= lo,
  };
}

/**
 * Repair the story on load. Ended days are saved in envelopes (storyFrom..storyTo) and can never be undone,
 * so the line index is never lower than the furthest envelope. Missing unlock dates are rebuilt from those
 * envelopes and from today's start point; anything older stays '' (shown as "earlier").
 */
export function repairStory(s: GameState): GameState {
  const total = storyLength();
  let furthest = 0;
  for (const e of s.envelopes) if (typeof e.storyTo === 'number' && Number.isFinite(e.storyTo)) furthest = Math.max(furthest, e.storyTo);
  furthest = Math.min(total, furthest);
  let { line, seen } = s.story;
  let day = s.day;
  if (line < furthest) {
    const doneToday = stepsDoneToday(s);
    line = Math.min(total, furthest + doneToday);
    seen = Math.max(seen, line);
    day = { ...day, storyAtStart: furthest };
  }
  const dates = [...(s.story.dates ?? [])];
  const fill = (from: number, to: number, date: string) => {
    for (let i = Math.max(0, from); i < Math.min(line, to); i++) if (!dates[i]) dates[i] = date;
  };
  for (const e of s.envelopes) {
    if (typeof e.storyFrom === 'number' && typeof e.storyTo === 'number') fill(e.storyFrom, e.storyTo, e.dayKey.split('~')[0]);
  }
  fill(storyAtStartOf({ ...s, day }), line, day.dayKey.split('~')[0]);
  for (let i = 0; i < line; i++) if (typeof dates[i] !== 'string') dates[i] = '';
  const sameDates = dates.length === (s.story.dates ?? []).length && dates.every((d, i) => d === s.story.dates?.[i]);
  if (line === s.story.line && seen === s.story.seen && day === s.day && sameDates) return s;
  return { ...s, day, story: { ...s.story, line, seen, dates } };
}

/** Tester only: put the story back to line 1. Kept apart from "start a new day", which never touches the story. */
export function rewindStory(s: GameState): GameState {
  return { ...s, story: { line: 0, seen: 0, endSeen: false, dates: [] }, day: { ...s.day, storyAtStart: 0, storyPopup: null } };
}

export interface StoryLogLine { index: number; text: string; date: string }
export interface StoryLogScene { scene: StoryScene; character: StoryCharacter | undefined; lines: StoryLogLine[]; lockedInScene: number }

/** Everything unlocked so far, grouped by scene, plus a count of what is still locked (no text, no scene names). */
export function storyLog(s: GameState): { scenes: StoryLogScene[]; unlocked: number; locked: number; lockedLater: number; ranOut: boolean } {
  const beats = storyBeats();
  const line = Math.max(0, Math.min(beats.length, s.story.line));
  const scenes: StoryLogScene[] = [];
  for (const b of beats.slice(0, line)) {
    let group = scenes[scenes.length - 1];
    if (!group || group.scene.id !== b.scene.id) {
      group = { scene: b.scene, character: CHARACTERS[b.scene.character], lines: [], lockedInScene: 0 };
      scenes.push(group);
    }
    group.lines.push({ index: b.index, text: b.text, date: s.story.dates?.[b.index] || '' });
  }
  const last = scenes[scenes.length - 1];
  if (last) last.lockedInScene = last.scene.lines.length - last.lines.length;
  const locked = beats.length - line;
  return { scenes, unlocked: line, locked, lockedLater: locked - (last?.lockedInScene ?? 0), ranOut: line >= beats.length };
}
