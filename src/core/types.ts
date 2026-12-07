// UI-free game types. Nothing in src/core may import React, the DOM or a skin.

export const STEP_IDS = [
  'meditate',
  'momentum',
  'elixir',
  'movement',
  'transformation',
  'spell',
  'starjar',
] as const;
export type StepId = (typeof STEP_IDS)[number];

/** Versions of each step, in unlock order. Unlock levels live in rules.ts (VERSIONS). */
export const VERSION_IDS = ['short', 'long', 'v3', 'v4'] as const;
export type Version = (typeof VERSION_IDS)[number];

export type ThemeMode = 'day' | 'night';
export type ThemeOverride = 'auto' | ThemeMode;
export type StepStatus = 'idle' | 'started' | 'done';

export type StepData = Record<string, string | number | boolean>;

export interface StepState {
  version: Version;
  status: StepStatus;
  /** seconds for timed steps (meditate = seconds meditated, momentum = wand charge seconds) */
  progress: number;
  data: StepData;
}

export interface DayState {
  /** local date 'YYYY-MM-DD', or 'YYYY-MM-DD~n' for tester-forced extra days */
  dayKey: string;
  steps: Record<StepId, StepState>;
  /** today's stardust meter (the day's energy), 0..stardustMax */
  stardust: number;
  /** tools picked for Spell of the Day (up to SPELL_MAX_TOOLS) */
  spellToolIds: string[];
  /** extra tools added to today only (pinned tools show every day) */
  addedTools: string[];
  toolsDone: string[];
  ended: boolean;
  /** ISO timestamps for cards finished today, keyed by step id or 'tool:<id>'. Used for the 5-minute follow-up reminder. */
  completedAt: Record<string, string>;
  /** Mirror checklist for today: which stage, which actions, and whether today already counted as a finished day */
  mirror: { stage: number; actionIds: string[]; counted: boolean };
  /** Morning character visit: seen today, and the optional side quest */
  visit: { seen: boolean; sideQuest: 'none' | 'accepted' | 'done' };
  /** Today's outfit (Mirror step): slot -> piece id */
  outfit: { pieces: Record<string, string> };
  /** story.line at the start of this day, so today's steps add from here */
  storyAtStart: number;
  /** Pending story popup: a line index, or 'end' when the sample story has run out */
  storyPopup: number | 'end' | null;
  /** the choice popup is waiting to show (queued after the first finished step once a choice is due) */
  choicePrompt: boolean;
}

/** The 10 level-up reward types from the spec, in the spec's order. */
export const REWARD_TYPES = [
  'tool', // 1 Mystery tool envelope
  'ability', // 2 New ability
  'quest', // 3 Side quest card (real life)
  'portal', // 4 Portal pages
  'mail', // 5 Monchii Mail drop (real life)
  'sendSpell', // 6 Send a spell (real life)
  'jackpot', // 7 Joules jackpot
  'persona', // 8 Persona chapter
  'song', // 9 A song or rampage made for you
  'guild', // 10 Guild door (real life, community)
] as const;
export type RewardType = (typeof REWARD_TYPES)[number];

/** Small reward: end-of-day joules arrive in an envelope the user taps open. */
export interface Envelope {
  id: string;
  dayKey: string;
  base: number;
  multiplier: number;
  joules: number;
  opened: boolean;
  /** story scene of the day this envelope closed (older letters used its evening line) */
  sceneId?: string;
  /** line index at the start of the day this envelope closed */
  storyFrom?: number;
  /** line index when the day ended (recap is storyFrom..storyTo, and does not skip ahead) */
  storyTo?: number;
  /** read-through the recap belongs to (missing = 0) */
  storyRun?: number;
  /** filled in when opened, so the UI can animate the gauge */
  result?: {
    levelBefore: number;
    joulesBefore: number;
    levelAfter: number;
    joulesAfter: number;
    chestIds: string[];
    /** the letter (sample content) inside this envelope */
    letterId?: string;
  };
}

/** Big reward: a chest for each level gained, tapped open. */
export interface Chest {
  id: string;
  level: number;
  rewardType: RewardType;
  opened: boolean;
  /** set when a 'tool' chest unlocks a new Toolbox tool */
  unlockedToolId?: string;
  /** wardrobe piece found in this chest */
  pieceId?: string;
}

export interface ToolState {
  unlocked: boolean;
  pinned: boolean;
  starred: boolean;
  sectionId: string | null;
}

export interface Section {
  id: string;
  name: string;
}

export interface Star {
  id: string;
  dayKey: string;
  text: string;
}

export interface Settings {
  skinId: string;
  /** tester: 1 real second = 60 timer seconds */
  fastTimers: boolean;
  /** tester: steps never block on missing stardust */
  ignoreStardustCost: boolean;
  /** HOOK for later: combined Momentum + Movement mode. Not built; always false in v1. */
  combineMomentumMovement: boolean;
  /** chosen Momentum track id from the bundled royalty-free list ('' = none picked) */
  musicTrackId: string;
  /** day/night look follows the clock ('auto'); tester can force one */
  themeOverride: ThemeOverride;
  /** Me > Sound and buzz: true = no chime and no vibration */
  feedbackMuted: boolean;
}

import type { PersonaState } from './persona';

export interface GameState {
  version: 1;
  day: DayState;
  dayCount: number;
  level: number;
  /** joules collected towards the current level */
  levelJoules: number;
  totalJoules: number;
  lifetime: { stardustEarned: number; stardustSpent: number };
  envelopes: Envelope[];
  chests: Chest[];
  rewardHistory: RewardType[];
  tools: Record<string, ToolState>;
  sections: Section[];
  stars: Star[];
  settings: Settings;
  /** Mirror persona (character creator + goal feeling) */
  persona: PersonaState;
  /** Mirror progression: days where every checklist action was done. Not calendar days. */
  mirror: { completedDays: number };
  /** Dress-up wardrobe: pieces owned (start pieces + chest finds) and saved looks */
  wardrobe: WardrobeState;
  /** Daily story: line = how many lines are unlocked across every scene; seen = lines already shown in a popup; endSeen = the "more story is coming" note was already shown */
  story: {
    line: number;
    seen: number;
    endSeen: boolean;
    dates: string[];
    /** node ids walked in this read-through (src/core/branches.ts); the last one is the current node */
    path: string[];
    /** choices made at forks, in order */
    choices: StoryChoice[];
    /** quest tags from the last choice; suggestions lean on them until the next choice */
    lean: string[];
    /** side quests opened by choices; the bonus line unlocks when done */
    sideQuests: { node: string; pick: 'A' | 'B'; openedOn: string; doneOn: string | null }[];
    /** endings reached in earlier read-throughs */
    endings: { ending: 'A' | 'B'; on: string }[];
    /** read-through number (goes up when starting over), so old envelopes don't mix into a new read */
    run: number;
    /** date the choice popup was last offered (one offer a day, a tester new day doesn't re-offer) */
    offeredOn: string;
  };
  // dates[i] = the day (YYYY-MM-DD) line i was unlocked, or '' when an older save did not record it
  /** local date (YYYY-MM-DD) the morning sunrise scene last played; missing = not yet today */
  sunriseOn?: string;
  /** side quests added to today or tomorrow (see sideQuestPlan.ts) */
  plannedQuests: import('./sideQuestPlan').PlannedSideQuest[];
  nextId: number;
}

export interface SavedLook {
  id: string;
  name: string;
  /** slot -> piece id */
  pieces: Record<string, string>;
  /** the goal feeling it was saved for ('' if none) */
  feeling: string;
}

export interface WardrobeState {
  owned: string[];
  looks: SavedLook[];
  /** hide bonus numbers in the picker and just choose on style */
  looksOnly: boolean;
}

export interface StoryChoice {
  node: string;
  pick: 'A' | 'B';
  /** YYYY-MM-DD the choice was made ('' for choices carried over from the straight story) */
  on: string;
  /** ms timestamp, for the 5-second undo */
  at: number;
  /** storyAtStart before the pick, so undo can put it back */
  startBefore: number;
  migrated?: boolean;
}
