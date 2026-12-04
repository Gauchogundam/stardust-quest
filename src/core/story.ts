// Morning character visit + daily story. Scenes and characters live in src/data/sampleContent.json (SAMPLE text).
// Story progress counts days PLAYED (any step or tool done that day), never calendar days, so missed days just pause it.
import content from '../data/sampleContent.json';
import { STEP_IDS, type GameState } from './types';

export interface StoryCharacter { name: string; shape: 'round' | 'hat' | 'bun' | 'wings'; color: string; sample: boolean; about: string }
export interface StoryScene {
  id: string;
  sample: boolean;
  character: string;
  lines: string[];
  /** flavours today's Spell of the Day; {tool} becomes today's suggested tool */
  spellLine: string;
  /** one optional side quest (or null) */
  sideQuest: string | null;
  /** the next story line, delivered in tonight's letter */
  eveningLine: string;
}

export const CHARACTERS = content.characters as Record<string, StoryCharacter>;
export const STORY = content.story as StoryScene[];

/** Line 1 shows in the morning; each milestone (steps done today) unlocks the next line. 7 = all seven M's. */
export const STORY_MILESTONES = [2, 4, 7];
/** Small optional reward for doing the side quest. */
export const SIDE_QUEST_JOULES = 3;

/** Today's scene: chapter = days played so far. Past the last sample scene it stays on the last one. */
export function sceneForChapter(chapter: number): StoryScene {
  return STORY[Math.max(0, Math.min(STORY.length - 1, chapter))];
}
export const todayScene = (s: GameState) => sceneForChapter(s.story.chapter);
export const storyRanOut = (s: GameState) => s.story.chapter >= STORY.length - 1;

const doneToday = (s: GameState) => STEP_IDS.filter((id) => s.day.steps[id].status === 'done').length;

/** How many of today's scene lines are showing. */
export function linesUnlocked(s: GameState): number {
  const n = doneToday(s);
  return Math.min(todayScene(s).lines.length, 1 + STORY_MILESTONES.filter((m) => n >= m).length);
}
/** Steps still needed for the next line (null when every line is showing). */
export function stepsToNextLine(s: GameState): number | null {
  const shown = linesUnlocked(s);
  if (shown >= todayScene(s).lines.length) return null;
  return STORY_MILESTONES[shown - 1] - doneToday(s);
}

/** A day counts as played if any step or tool was done. */
export const dayPlayed = (s: GameState) => doneToday(s) > 0 || s.day.toolsDone.length > 0;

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
