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
    return { line, seen: Math.max(seen, line), endSeen: data.endSeen === true };
  }
  if (!data || typeof data.chapter !== 'number' || !Number.isFinite(data.chapter)) {
    return { line: 0, seen: 0, endSeen: false };
  }
  const chapter = Math.max(0, Math.floor(data.chapter));
  const before = STORY.slice(0, Math.min(chapter, STORY.length)).reduce((n, sc) => n + sc.lines.length, 0);
  const current = STORY[Math.min(chapter, STORY.length - 1)] ?? STORY[0];
  const inScene = chapter >= STORY.length ? 0 : oldLinesUnlocked(doneInDay(day), current.lines.length);
  const line = Math.max(0, Math.min(total, before + inScene));
  return { line, seen: line, endSeen: line >= total };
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

  const story = { line: expected, seen, endSeen };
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
