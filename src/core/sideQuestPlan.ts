// Side quests you add to a day: "Add to today" or "Add to tomorrow" after accepting one.
// Both kinds use this: the morning visit's side quest and the story side quests opened by choices.
// An added side quest shows in that day's Today list and is ticked off there like other quests.
// If it is not done by the end of its day it just goes away quietly: no penalty, nothing lost.
import { nodeById } from './branches';
import type { GameState } from './types';

export type SideQuestSource = 'visit' | 'story';
export type PlanDay = 'today' | 'tomorrow';

export interface PlannedSideQuest {
  id: string;
  source: SideQuestSource;
  /** scene id for a visit quest, "node:pick" for a story quest */
  ref: string;
  text: string;
  sample: boolean;
  /** the local date it is on the list for */
  forDate: string;
  addedOn: string;
  doneOn: string | null;
}

const dateOf = (dayKey: string) => dayKey.split('~')[0];
export const todayOf = (s: GameState) => dateOf(s.day.dayKey);

/** The calendar day after a 'YYYY-MM-DD' date. */
export function nextDate(d: string): string {
  const t = new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)) + 1));
  return t.toISOString().slice(0, 10);
}

export const storyRef = (node: string, pick: 'A' | 'B') => `${node}:${pick}`;

const plans = (s: GameState): PlannedSideQuest[] => (Array.isArray(s.plannedQuests) ? s.plannedQuests : []);

/** The plan for this side quest that still counts: on today's or a later list (done or not). Past days' plans have expired. */
export function activePlan(s: GameState, ref: string): PlannedSideQuest | undefined {
  const today = todayOf(s);
  return plans(s).find((p) => p.ref === ref && p.forDate >= today);
}

/** Side quests on today's list (done ones too, so they show a tick). */
export const todaysPlannedQuests = (s: GameState) => plans(s).filter((p) => p.forDate === todayOf(s));

/**
 * Add a side quest to today or tomorrow. A visit quest must be accepted first; a story quest must still be open.
 * One plan per side quest at a time; today needs the day to still be open.
 */
export function addSideQuest(
  s: GameState,
  q: { source: SideQuestSource; ref: string; text: string; sample: boolean },
  when: PlanDay,
): GameState {
  if (!q.text || activePlan(s, q.ref)) return s;
  if (when === 'today' && s.day.ended) return s;
  if (q.source === 'visit' && s.day.visit.sideQuest !== 'accepted') return s;
  const today = todayOf(s);
  const plan: PlannedSideQuest = { id: `sq${s.nextId}`, source: q.source, ref: q.ref, text: q.text, sample: q.sample, forDate: when === 'today' ? today : nextDate(today), addedOn: today, doneOn: null };
  return { ...s, nextId: s.nextId + 1, plannedQuests: [...plans(s), plan] };
}

/** Take an added side quest off its day again (only while it is not done). */
export function removeSideQuest(s: GameState, id: string): GameState {
  const p = plans(s).find((x) => x.id === id);
  if (!p || p.doneOn) return s;
  return { ...s, plannedQuests: plans(s).filter((x) => x.id !== id) };
}

/** Tick an added side quest off in today's list. A story quest also unlocks its bonus line. */
/** Reminder card id for an added side quest ("tool:" so the backend drops it on later days). */
export const sideCardId = (id: string) => `tool:side:${id}`;

export function completeSideQuest(s: GameState, id: string, at?: string): GameState {
  const today = todayOf(s);
  const p = plans(s).find((x) => x.id === id);
  if (!p || p.doneOn || p.forDate !== today || s.day.ended) return s;
  let next: GameState = { ...s, plannedQuests: plans(s).map((x) => (x.id === id ? { ...x, doneOn: today } : x)) };
  // stamp it like other cards so the 5-minute follow-up reminder can fire
  if (at) next = { ...next, day: { ...next.day, completedAt: { ...next.day.completedAt, [sideCardId(id)]: at } } };
  if (p.source === 'story') {
    const [node, pick] = p.ref.split(':');
    next = { ...next, story: { ...next.story, sideQuests: next.story.sideQuests.map((q) => (q.node === node && q.pick === pick && !q.doneOn ? { ...q, doneOn: today } : q)) } };
  }
  return next;
}

/** Undo a tick from today (the undo toast). */
export function undoSideQuest(s: GameState, id: string): GameState {
  const today = todayOf(s);
  const p = plans(s).find((x) => x.id === id);
  if (!p || p.doneOn !== today || s.day.ended) return s;
  const completedAt = { ...s.day.completedAt };
  delete completedAt[sideCardId(id)];
  let next: GameState = { ...s, day: { ...s.day, completedAt }, plannedQuests: plans(s).map((x) => (x.id === id ? { ...x, doneOn: null } : x)) };
  if (p.source === 'story') {
    const [node, pick] = p.ref.split(':');
    next = { ...next, story: { ...next.story, sideQuests: next.story.sideQuests.map((q) => (q.node === node && q.pick === pick && q.doneOn === today ? { ...q, doneOn: null } : q)) } };
  }
  return next;
}

/** Visit side quests ticked off today (each earns SIDE_QUEST_JOULES, like the old "I did it"). */
export const visitQuestsDoneToday = (s: GameState) => todaysPlannedQuests(s).filter((p) => p.source === 'visit' && p.doneOn === todayOf(s)).length;

/**
 * New day housekeeping (called from rollover): plans from earlier days are dropped (unfinished ones expire quietly).
 * On the tester's "new day" (same date) today's finished ones are dropped too, so their joules are not counted twice.
 */
export function prunePlans(s: GameState, forcedSameDate: boolean): GameState {
  const today = todayOf(s);
  const kept = plans(s).filter((p) => p.forDate > today || (p.forDate === today && !(forcedSameDate && p.doneOn)));
  return kept.length === plans(s).length && Array.isArray(s.plannedQuests) ? s : { ...s, plannedQuests: kept };
}

/** Load-time repair: keep only well-formed plans. */
export function normalisePlans(v: unknown): PlannedSideQuest[] {
  if (!Array.isArray(v)) return [];
  return v.filter((p): p is PlannedSideQuest =>
    !!p && typeof p.id === 'string' && (p.source === 'visit' || p.source === 'story') && typeof p.ref === 'string' && typeof p.text === 'string' && typeof p.forDate === 'string' && (p.doneOn === null || typeof p.doneOn === 'string'),
  ).map((p) => ({ ...p, sample: p.sample === true, addedOn: typeof p.addedOn === 'string' ? p.addedOn : p.forDate }));
}

/** Text of a story side quest (for the plan), or '' if the node changed. */
export const storyQuestText = (node: string, pick: 'A' | 'B') => nodeById(node)?.choices[pick === 'A' ? 0 : 1]?.sideQuest ?? '';
