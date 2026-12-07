// Game rules as pure functions: (state, ...args) => new state. No UI, no storage, no clock.
// Callers pass the date / random source in, which keeps everything unit-testable.
import {
  MOVEMENT_MOVE_COUNT,
  REWARD_VARIETY_WINDOW,
  STARDUST_MAX,
  SPELL_MAX_TOOLS,
  STAR_NOTE_MAX,
  STARDUST_PER_SECOND,
  VERSIONS,
  STARTING_UNLOCKED_TOOLS,
  STEP_RULES,
  TOOL_COST,
  TOOL_IDS,
  TOOL_JOULES,
  WAND_MULTIPLIER,
  joulesForLevel,
} from './rules';
import {
  REWARD_TYPES,
  STEP_IDS,
  type Chest,
  type DayState,
  type Envelope,
  type GameState,
  type RewardType,
  type Settings,
  type StepId,
  type StepState,
  type Version,
} from './types';
import { emptyPersona, problemById } from './persona';
import { MIRROR_ACTIONS, actionsForStage, mirrorKey, stageFor, type MirrorAction } from './mirror';
import { pickSuggestion, spellSwapOptions } from './spell';
import { STARTING_PIECES, letterForIndex, nextChestPiece } from './content';
import { SIDE_QUEST_JOULES, applyStoryProgress, newStory, todayScene } from './story';
import { outfitBonus, outfitChosen } from './wardrobe';
import { prunePlans, visitQuestsDoneToday } from './sideQuestPlan';

export type Rng = () => number;

// ---------- creation / day handling ----------

function newStep(): StepState {
  return { version: 'short', status: 'idle', progress: 0, data: {} };
}

export function newDay(dayKey: string): DayState {
  const steps = {} as Record<StepId, StepState>;
  for (const id of STEP_IDS) steps[id] = newStep();
  return { dayKey, steps, stardust: 0, spellToolIds: [], addedTools: [], toolsDone: [], ended: false, completedAt: {}, mirror: { stage: 1, actionIds: [], counted: false }, visit: { seen: false, sideQuest: 'none' }, outfit: { pieces: {} }, storyAtStart: 0, storyPopup: null, choicePrompt: false };
}

export const defaultSettings: Settings = {
  skinId: 'magic',
  fastTimers: false,
  ignoreStardustCost: false,
  combineMomentumMovement: false,
  musicTrackId: '',
  themeOverride: 'auto',
  feedbackMuted: false,
};

export function createInitialState(todayDate: string): GameState {
  const tools: GameState['tools'] = {};
  TOOL_IDS.forEach((id, i) => {
    tools[id] = { unlocked: i < STARTING_UNLOCKED_TOOLS, pinned: false, starred: false, sectionId: null };
  });
  return planSpellDay(planMirrorDay({
    version: 1,
    day: newDay(todayDate),
    dayCount: 0,
    level: 1,
    levelJoules: 0,
    totalJoules: 0,
    lifetime: { stardustEarned: 0, stardustSpent: 0 },
    envelopes: [],
    chests: [],
    rewardHistory: [],
    tools,
    sections: [],
    stars: [],
    settings: { ...defaultSettings },
    persona: emptyPersona(),
    mirror: { completedDays: 0 },
    wardrobe: { owned: [...STARTING_PIECES], looks: [], looksOnly: false },
    story: newStory(),
    plannedQuests: [],
    nextId: 1,
  }));
}

function genId(s: GameState, prefix: string): [GameState, string] {
  return [{ ...s, nextId: s.nextId + 1 }, `${prefix}${s.nextId}`];
}

const datePart = (key: string) => key.split('~')[0];

/**
 * Start a new day if the date changed (or `force` for the tester button).
 * A day left un-ended is closed automatically and its joules wait in an envelope.
 */
export function rollover(s: GameState, todayDate: string, force = false, actions: MirrorAction[] = MIRROR_ACTIONS): GameState {
  if (!force && datePart(s.day.dayKey) === todayDate) return s;
  // A day with nothing earned just disappears; otherwise it is closed and its joules wait in an envelope.
  const prevSpell = s.day.spellToolIds[0];
  let next = s.day.ended || dayJoules(s).total === 0 ? s : endDay(s);
  // The story line index is already saved; a new day just remembers where it paused.
  const dayCount = next.dayCount + 1;
  const key = force ? `${todayDate}~${dayCount}` : todayDate;
  next = { ...next, dayCount, day: { ...newDay(key), storyAtStart: next.story.line } };
  next = prunePlans(next, force && datePart(s.day.dayKey) === todayDate);
  return planSpellDay(planMirrorDay(next, actions), prevSpell);
}

/**
 * Make sure today has exactly one suggested Spell of the Day tool (unlocked).
 * Leaves a pick alone once it is set, so a swap sticks for the day. A new day starts empty and gets a fresh pick.
 */
export function planSpellDay(s: GameState, prevId?: string): GameState {
  if (s.day.steps.spell.status === 'done') return s;
  const valid = s.day.spellToolIds.filter((id) => s.tools[id]?.unlocked);
  if (valid.length >= 1) {
    if (valid.length === 1 && s.day.spellToolIds.length === 1 && valid[0] === s.day.spellToolIds[0]) return s;
    return { ...s, day: { ...s.day, spellToolIds: [valid[0]] } };
  }
  const picked = pickSuggestion(s, prevId);
  return { ...s, day: { ...s.day, spellToolIds: picked ? [picked] : [] } };
}

/** Replace today's suggestion with one of the short swap-list tools. */
export function swapSpellTool(s: GameState, toolId: string): GameState {
  if (s.day.ended || s.day.steps.spell.status === 'done') return s;
  if (!spellSwapOptions(s).includes(toolId)) return s;
  return { ...s, day: { ...s.day, spellToolIds: [toolId] } };
}

// ---------- costs / helpers ----------

// ---------- Mirror checklist progression ----------

/**
 * Set today's Mirror checklist: the stage comes from how many days were fully finished (not calendar days),
 * the actions from the Notion-synced list and the problem they picked. A finished day is left alone.
 */
export function planMirrorDay(s: GameState, actions: MirrorAction[] = MIRROR_ACTIONS): GameState {
  if (s.day.steps.transformation.status === 'done') return s;
  const stage = stageFor(s.mirror.completedDays, actions);
  const title = problemById(s.persona.problemId)?.title ?? '';
  const actionIds = actionsForStage(actions, stage, title).map((a) => a.id);
  const cur = s.day.mirror;
  if (cur.stage === stage && cur.actionIds.length === actionIds.length && cur.actionIds.every((id, i) => id === actionIds[i])) return s;
  return { ...s, day: { ...s.day, mirror: { ...cur, stage, actionIds } } };
}

function countMirrorDay(s: GameState): GameState {
  if (s.day.mirror.counted) return s;
  return { ...s, mirror: { completedDays: s.mirror.completedDays + 1 }, day: { ...s.day, mirror: { ...s.day.mirror, counted: true } } };
}

function uncountMirrorDay(s: GameState): GameState {
  if (!s.day.mirror.counted) return s;
  return { ...s, mirror: { completedDays: Math.max(0, s.mirror.completedDays - 1) }, day: { ...s.day, mirror: { ...s.day.mirror, counted: false } } };
}

export const mirrorChecked = (s: GameState): number => s.day.mirror.actionIds.filter((id) => s.day.steps.transformation.data[mirrorKey(id)] === true).length;

export const stepCost = (id: StepId) => STEP_RULES[id].cost;
export const stepTarget = (s: GameState, id: StepId) =>
  // Mirror = pick today's outfit (1) + every checklist action.
  id === 'transformation' ? 1 + s.day.mirror.actionIds.length : STEP_RULES[id].target[s.day.steps[id].version];
export const stepBaseJoules = (s: GameState, id: StepId) => STEP_RULES[id].joules[s.day.steps[id].version];

export function canAfford(s: GameState, cost: number): boolean {
  return s.settings.ignoreStardustCost || s.day.stardust >= cost;
}

function spend(s: GameState, cost: number): GameState {
  const paid = Math.min(cost, s.day.stardust);
  return {
    ...s,
    day: { ...s.day, stardust: s.day.stardust - paid },
    lifetime: { ...s.lifetime, stardustSpent: s.lifetime.stardustSpent + paid },
  };
}

function patchStep(s: GameState, id: StepId, patch: Partial<StepState>): GameState {
  return { ...s, day: { ...s.day, steps: { ...s.day.steps, [id]: { ...s.day.steps[id], ...patch } } } };
}

const locked = (s: GameState) => s.day.ended;

export const starsToday = (s: GameState) => s.stars.filter((x) => x.dayKey === s.day.dayKey).length;

export function stepsDone(s: GameState): number {
  return STEP_IDS.filter((id) => s.day.steps[id].status === 'done').length;
}

// ---------- steps ----------

export function isVersionUnlocked(level: number, version: Version): boolean {
  const v = VERSIONS.find((x) => x.id === version);
  return !!v && level >= v.unlockLevel;
}

export const unlockLevelOf = (version: Version) => VERSIONS.find((x) => x.id === version)?.unlockLevel ?? 1;

/**
 * Pick a version: only unlocked ones (earlier ones always stay selectable).
 * Allowed any time before the step is done. Switching after Begin takes the step back to "not begun":
 * the timer progress resets, what you typed or ticked is kept, and stardust already earned is kept.
 */
export function selectVersion(s: GameState, id: StepId, version: Version): GameState {
  const st = s.day.steps[id];
  if (locked(s) || st.status === 'done' || !isVersionUnlocked(s.level, version)) return s;
  if (st.version === version) return s;
  return patchStep(s, id, { version, status: 'idle', progress: 0 });
}

export function canStart(s: GameState, id: StepId): boolean {
  return !locked(s) && s.day.steps[id].status === 'idle' && canAfford(s, stepCost(id));
}

export function startStep(s: GameState, id: StepId): GameState {
  if (!canStart(s, id)) return s;
  return patchStep(spend(s, stepCost(id)), id, { status: 'started' });
}


/** Record / clear when a card was finished, so the 5-minute follow-up reminder can fire (or be cancelled on Undo). */
export function stampCompleted(s: GameState, cardId: string, at: string): GameState {
  if (!at) return s;
  return { ...s, day: { ...s.day, completedAt: { ...s.day.completedAt, [cardId]: at } } };
}
export function clearCompleted(s: GameState, cardId: string): GameState {
  if (!s.day.completedAt[cardId]) return s;
  const completedAt = { ...s.day.completedAt };
  delete completedAt[cardId];
  return { ...s, day: { ...s.day, completedAt } };
}

/** Add timed progress (Meditate: seconds meditated, Momentum: wand charge seconds). */
export function addTimedProgress(s: GameState, id: 'meditate' | 'momentum', seconds: number, at?: string): GameState {
  const step = s.day.steps[id];
  if (locked(s) || step.status !== 'started' || seconds <= 0) return s;
  const target = stepTarget(s, id);
  const add = Math.min(seconds, target - step.progress);
  const progress = step.progress + add;
  const becameDone = progress >= target;
  let next = patchStep(s, id, { progress, status: progress >= target ? 'done' : 'started' });
  if (id === 'meditate') {
    // Stardust fills the day's energy meter; 15 min = full bar. Partial minutes = partial bar.
    const room = STARDUST_MAX - next.day.stardust;
    const gain = Math.min(room, add * STARDUST_PER_SECOND);
    next = {
      ...next,
      day: { ...next.day, stardust: next.day.stardust + gain },
      lifetime: { ...next.lifetime, stardustEarned: next.lifetime.stardustEarned + gain },
    };
  }
  const stamped = becameDone && at ? stampCompleted(next, id, at) : next;
  return applyStoryProgress(stamped, s);
}

export function setStepData(s: GameState, id: StepId, key: string, value: string | number | boolean): GameState {
  if (locked(s) || s.day.steps[id].status === 'done') return s;
  return patchStep(s, id, { data: { ...s.day.steps[id].data, [key]: value } });
}

export function movementDone(s: GameState): number {
  const d = s.day.steps.movement.data;
  let n = 0;
  for (let i = 0; i < MOVEMENT_MOVE_COUNT; i++) if (d[`m${i}`] === true) n++;
  return n;
}

/** Progress towards a step's goal in its own units, 0..target. */
export function stepProgressUnits(s: GameState, id: StepId): number {
  const st = s.day.steps[id];
  switch (id) {
    case 'meditate':
    case 'momentum':
      return st.progress;
    case 'elixir':
      return (st.data.water === true ? 1 : 0) + (stepTarget(s, 'elixir') >= 2 && st.data.food === true ? 1 : 0);
    case 'movement':
      return movementDone(s);
    case 'transformation':
      return (outfitChosen(s) ? 1 : 0) + mirrorChecked(s);
    case 'spell':
      return s.day.spellToolIds.length;
    case 'starjar':
      return starsToday(s);
  }
}

export function canComplete(s: GameState, id: StepId): boolean {
  if (locked(s) || s.day.steps[id].status !== 'started') return false;
  if (id === 'meditate' || id === 'momentum') return false; // these finish by themselves
  return stepProgressUnits(s, id) >= stepTarget(s, id);
}

export function completeStep(s: GameState, id: StepId, at?: string): GameState {
  if (!canComplete(s, id)) return s;
  let next = patchStep(s, id, { status: 'done' });
  if (id === 'transformation') next = countMirrorDay(next);
  const stamped = at ? stampCompleted(next, id, at) : next;
  return applyStoryProgress(stamped, s);
}

/**
 * "Mark as done": the user did this outside the app (no timer). Gives the same completion credit as finishing it
 * in the app: the step is done, timed steps are filled to their target (Meditate also fills its stardust),
 * and no stardust is needed. Works from any not-done state, with any version.
 */
export function markStepDone(s: GameState, id: StepId, at?: string): GameState {
  const st = s.day.steps[id];
  if (locked(s) || st.status === 'done') return s;
  const begun = st.status === 'idle' ? patchStep(s, id, { status: 'started' }) : s;
  if (id === 'meditate' || id === 'momentum') return addTimedProgress(begun, id, stepTarget(begun, id) - begun.day.steps[id].progress, at);
  let data = begun.day.steps[id].data;
  // Mirror: doing it outside the app means every action on today's list counts as done.
  if (id === 'transformation') data = { ...data, ...Object.fromEntries(begun.day.mirror.actionIds.map((a) => [mirrorKey(a), true])) };
  let next = patchStep(begun, id, { status: 'done', data });
  if (id === 'transformation') next = countMirrorDay(next);
  const stamped = at ? stampCompleted(next, id, at) : next;
  return applyStoryProgress(stamped, s);
}

export const canMarkDone = (s: GameState, id: StepId) => !locked(s) && s.day.steps[id].status !== 'done';

/**
 * Undo a finished step, only while today is still open (before End my day).
 * Reverses stardust from Meditate, wand charge from Momentum, and the joules that step was going to pay
 * (joules are counted live from what's done, so they drop automatically). Progress resets; ticks and notes stay;
 * the version stays so she can switch to another (e.g. Long) and complete again.
 */
export function canUndoStep(s: GameState, id: StepId): boolean {
  return !locked(s) && s.day.steps[id].status === 'done';
}

export function undoStep(s: GameState, id: StepId): GameState {
  if (!canUndoStep(s, id)) return s;
  const st = s.day.steps[id];
  let next = s;
  if (id === 'meditate') {
    const gained = Math.min(s.day.stardust, st.progress * STARDUST_PER_SECOND);
    next = {
      ...s,
      day: { ...s.day, stardust: s.day.stardust - gained },
      lifetime: { ...s.lifetime, stardustEarned: Math.max(0, s.lifetime.stardustEarned - gained) },
    };
  }
  next = patchStep(next, id, { status: 'idle', progress: 0 });
  if (id === 'transformation') next = uncountMirrorDay(next);
  return applyStoryProgress(clearCompleted(next, id), s);
}

export function canUndoTool(s: GameState, toolId: string): boolean {
  return !locked(s) && s.day.toolsDone.includes(toolId);
}

export function undoTool(s: GameState, toolId: string): GameState {
  if (!canUndoTool(s, toolId)) return s;
  const next = clearCompleted({ ...s, day: { ...s.day, toolsDone: s.day.toolsDone.filter((x) => x !== toolId) } }, `tool:${toolId}`);
  return syncSpellFromTools(next);
}

/** Add or remove a tool from today's Spell of the Day (up to SPELL_MAX_TOOLS, unlocked tools only). */
export function toggleSpellTool(s: GameState, toolId: string): GameState {
  const t = s.tools[toolId];
  if (locked(s) || !t || !t.unlocked || s.day.steps.spell.status === 'done') return s;
  const has = s.day.spellToolIds.includes(toolId);
  if (!has && s.day.spellToolIds.length >= SPELL_MAX_TOOLS) return s;
  const spellToolIds = has ? s.day.spellToolIds.filter((x) => x !== toolId) : [...s.day.spellToolIds, toolId];
  return { ...s, day: { ...s.day, spellToolIds } };
}

export function addStar(s: GameState, text: string): GameState {
  const clean = text.trim().slice(0, STAR_NOTE_MAX);
  if (!clean) return s;
  const [n, id] = genId(s, 'star');
  return { ...n, stars: [{ id, dayKey: n.day.dayKey, text: clean }, ...n.stars] };
}

// ---------- wand / multiplier / joules ----------

export const wandCharged = (s: GameState) => s.day.steps.momentum.status === 'done';
export const dayMultiplier = (s: GameState) => (wandCharged(s) ? WAND_MULTIPLIER : 1);

export function dayJoules(s: GameState): { base: number; multiplier: number; total: number } {
  let base = 0;
  for (const id of STEP_IDS) if (s.day.steps[id].status === 'done') base += stepBaseJoules(s, id);
  base += s.day.toolsDone.length * TOOL_JOULES;
  if (s.day.visit.sideQuest === 'done') base += SIDE_QUEST_JOULES; // older saves: the old "I did it"
  base += visitQuestsDoneToday(s) * SIDE_QUEST_JOULES;
  base += outfitBonus(s);
  const multiplier = dayMultiplier(s);
  return { base, multiplier, total: base * multiplier };
}

// ---------- toolbox ----------

export function pinTool(s: GameState, toolId: string, pinned: boolean): GameState {
  const t = s.tools[toolId];
  if (!t || !t.unlocked) return s;
  return { ...s, tools: { ...s.tools, [toolId]: { ...t, pinned } } };
}

export function starTool(s: GameState, toolId: string, starred: boolean): GameState {
  const t = s.tools[toolId];
  if (!t || !t.unlocked) return s;
  return { ...s, tools: { ...s.tools, [toolId]: { ...t, starred } } };
}

/** Extra tools in today's list: pinned ones (every day) plus ones added for today only. Unlocked tools only. */
export function dayTools(s: GameState): string[] {
  return TOOL_IDS.filter((id) => s.tools[id].unlocked && (s.tools[id].pinned || s.day.addedTools.includes(id) || s.day.spellToolIds.includes(id)));
}

export function addToToday(s: GameState, toolId: string, on: boolean): GameState {
  const t = s.tools[toolId];
  if (locked(s) || !t || !t.unlocked) return s;
  const has = s.day.addedTools.includes(toolId);
  if (on === has) return s;
  const addedTools = on ? [...s.day.addedTools, toolId] : s.day.addedTools.filter((x) => x !== toolId);
  return { ...s, day: { ...s.day, addedTools } };
}

export function canCompleteTool(s: GameState, toolId: string): boolean {
  return !locked(s) && dayTools(s).includes(toolId) && !s.day.toolsDone.includes(toolId) && canAfford(s, TOOL_COST);
}
export function completeTool(s: GameState, toolId: string, at?: string): GameState {
  if (!canCompleteTool(s, toolId)) return s;
  const paid = spend(s, TOOL_COST);
  const next = { ...paid, day: { ...paid.day, toolsDone: [...paid.day.toolsDone, toolId] } };
  const stamped = at ? stampCompleted(next, `tool:${toolId}`, at) : next;
  return syncSpellFromTools(stamped, at);
}

/** True when today's Spell list is non-empty and every tool on it has been marked done. */
export function spellToolsAllDone(s: GameState): boolean {
  const ids = s.day.spellToolIds;
  return ids.length > 0 && ids.every((id) => s.day.toolsDone.includes(id));
}

const SPELL_AUTO = 'autoCompleted';

/**
 * When every tool in today's Spell list is done, finish the Spell step once (same credit
 * and feedback as marking it done by hand). If that auto-finish is later undone by
 * undoing a tool, the step and its joules go back too.
 */
export function syncSpellFromTools(s: GameState, at?: string): GameState {
  const st = s.day.steps.spell;
  if (spellToolsAllDone(s)) {
    if (st.status === 'done' || locked(s)) return s;
    const flagged = patchStep(s, 'spell', { data: { ...st.data, [SPELL_AUTO]: true } });
    return markStepDone(flagged, 'spell', at);
  }
  if (st.status === 'done' && st.data[SPELL_AUTO] === true) {
    const undone = undoStep(s, 'spell');
    return patchStep(undone, 'spell', { data: { ...undone.day.steps.spell.data, [SPELL_AUTO]: false } });
  }
  return s;
}

export function createSection(s: GameState, name: string): GameState {
  const clean = name.trim().slice(0, 30);
  if (!clean) return s;
  const [n, id] = genId(s, 'sec');
  return { ...n, sections: [...n.sections, { id, name: clean }] };
}

export function renameSection(s: GameState, sectionId: string, name: string): GameState {
  const clean = name.trim().slice(0, 30);
  if (!clean) return s;
  return { ...s, sections: s.sections.map((x) => (x.id === sectionId ? { ...x, name: clean } : x)) };
}

/** Deleting a section sends its tools back to 'unsorted'. */
export function deleteSection(s: GameState, sectionId: string): GameState {
  const tools = { ...s.tools };
  for (const [id, t] of Object.entries(tools)) if (t.sectionId === sectionId) tools[id] = { ...t, sectionId: null };
  return { ...s, tools, sections: s.sections.filter((x) => x.id !== sectionId) };
}

export function moveTool(s: GameState, toolId: string, sectionId: string | null): GameState {
  const t = s.tools[toolId];
  if (!t || (sectionId !== null && !s.sections.some((x) => x.id === sectionId))) return s;
  return { ...s, tools: { ...s.tools, [toolId]: { ...t, sectionId } } };
}

// ---------- end of day, levels, rewards ----------

/**
 * Pick a reward type. Never the same as the previous one; also prefers types not seen
 * in the last few rewards, so the rotation feels varied.
 */
export function pickRewardType(history: RewardType[], rng: Rng = Math.random): RewardType {
  const last = history[history.length - 1];
  const recent = history.slice(-REWARD_VARIETY_WINDOW);
  let pool = REWARD_TYPES.filter((t) => t !== last && !recent.includes(t));
  if (pool.length === 0) pool = REWARD_TYPES.filter((t) => t !== last);
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

/** End my day: freezes the day and seals today's joules in an envelope (opened by the user). */
export function endDay(s: GameState): GameState {
  if (s.day.ended) return s;
  const { base, multiplier, total } = dayJoules(s);
  const [n, id] = genId(s, 'env');
  const envelope: Envelope = { id, dayKey: s.day.dayKey, base, multiplier, joules: total, opened: false, sceneId: todayScene(s).id, storyFrom: Math.max(0, s.day.storyAtStart), storyTo: s.story.line, storyRun: s.story.run ?? 0 };
  return { ...n, day: { ...n.day, ended: true }, envelopes: [...n.envelopes, envelope] };
}

/** Open an envelope: collect its joules, fill the level gauge, and create a chest per level gained. */
export function openEnvelope(s: GameState, envelopeId: string, rng: Rng = Math.random): GameState {
  const env = s.envelopes.find((e) => e.id === envelopeId);
  if (!env || env.opened) return s;
  let state = s;
  let level = s.level;
  let into = s.levelJoules + env.joules;
  const chestIds: string[] = [];
  const chests: Chest[] = [...s.chests];
  const history = [...s.rewardHistory];
  while (into >= joulesForLevel(level)) {
    into -= joulesForLevel(level);
    level += 1;
    const [n, id] = genId(state, 'chest');
    state = n;
    const rewardType = pickRewardType(history, rng);
    history.push(rewardType);
    chests.push({ id, level, rewardType, opened: false });
    chestIds.push(id);
  }
  const result = {
    levelBefore: s.level,
    joulesBefore: s.levelJoules,
    levelAfter: level,
    joulesAfter: into,
    chestIds,
    letterId: letterForIndex(s.envelopes.filter((e) => e.opened).length).id,
  };
  return {
    ...state,
    level,
    levelJoules: into,
    totalJoules: s.totalJoules + env.joules,
    chests,
    rewardHistory: history,
    envelopes: s.envelopes.map((e) => (e.id === envelopeId ? { ...e, opened: true, result } : e)),
  };
}

/** Open a chest. A 'tool' reward unlocks the next locked Toolbox tool; every chest adds the next wardrobe piece. Texts are in sampleContent.json. */
export function openChest(s: GameState, chestId: string): GameState {
  const chest = s.chests.find((c) => c.id === chestId);
  if (!chest || chest.opened) return s;
  let tools = s.tools;
  let unlockedToolId: string | undefined;
  if (chest.rewardType === 'tool') {
    unlockedToolId = TOOL_IDS.find((id) => !s.tools[id].unlocked);
    if (unlockedToolId) tools = { ...s.tools, [unlockedToolId]: { ...s.tools[unlockedToolId], unlocked: true } };
  }
  // Every chest also holds the next wardrobe piece (until all are found).
  const piece = nextChestPiece(s.wardrobe.owned);
  return {
    ...s,
    tools,
    wardrobe: piece ? { ...s.wardrobe, owned: [...s.wardrobe.owned, piece.id] } : s.wardrobe,
    chests: s.chests.map((c) => (c.id === chestId ? { ...c, opened: true, unlockedToolId, pieceId: piece?.id } : c)),
  };
}

export const unopenedEnvelopes = (s: GameState) => s.envelopes.filter((e) => !e.opened);
export const unopenedChests = (s: GameState) => s.chests.filter((c) => !c.opened);

// ---------- settings / reset ----------

export function updateSettings(s: GameState, patch: Partial<Settings>): GameState {
  return { ...s, settings: { ...s.settings, ...patch } };
}

export function resetAll(todayDate: string, keep?: Partial<Settings>): GameState {
  const fresh = createInitialState(todayDate);
  return keep ? { ...fresh, settings: { ...fresh.settings, ...keep } } : fresh;
}

