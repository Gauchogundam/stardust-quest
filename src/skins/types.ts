// The contract every skin implements. A skin = look + words. It never contains game rules.
import type { ComponentType } from 'react';
import type { RewardType, StepId } from '../core/types';

export interface StepCopy {
  name: string;
  icon: string;
  /** one-liner shown on the quest card / top of the step */
  summary: string;
  /** short and long version descriptions */
  short: string;
  long: string;
  /** text behind the small 'why we do this' info button */
  why: string;
  /** movement only: names of the routine's moves */
  moves?: string[];
}

export interface Labels {
  appName: string;
  tagline: string;
  tabToday: string;
  tabToolbox: string;
  tabJar: string;
  tabMe: string;
  todayTitle: string;
  todayProgress: (done: number, total: number) => string;
  stardustName: string;
  jouleName: string;
  levelName: string;
  energyLabel: string;
  wandLabel: string;
  multiplierOn: string;
  multiplierOff: string;
  extraToolsTitle: string;
  extraToolsEmpty: string;
  doTool: (cost: number) => string;
  toolDone: string;
  endMyDay: string;
  dayCompleteBanner: string;
  dayCompleteDone: string;
  openRewards: string;
  chooseVersion: string;
  versionShort: string;
  versionLong: string;
  versionLocked: string;
  begin: (cost: number) => string;
  notEnoughStardust: (need: number) => string;
  stepDone: string;
  earned: (base: number, mult: number, total: number) => string;
  markDone: string;
  close: string;
  whyTitle: string;
  infoLabel: string;
  stepTodo: string;
  stepInProgress: string;
  // meditate
  timerStart: string;
  timerPause: string;
  timerResume: string;
  meditateHint: string;
  fastTimerNote: string;
  // momentum
  musicTitle: string;
  musicPlaceholder: string;
  musicSave: string;
  musicClear: string;
  musicInvalid: string;
  musicNone: string;
  wandHint: string;
  chargeStart: string;
  chargePause: string;
  chargeResume: string;
  wandFull: string;
  // elixir
  waterLabel: string;
  foodLabel: string;
  // transformation
  feelLabel: string;
  feelPlaceholder: string;
  outfitLabel: string;
  outfitPlaceholder: string;
  // spell
  spellPick: string;
  spellEmpty: string;
  spellToday: string;
  // star jar
  starPlaceholder: string;
  starCatch: string;
  starJarEmpty: string;
  starJarTitle: string;
  starJarIntro: string;
  starsToday: (n: number, goal: number) => string;
  // toolbox
  toolboxTitle: string;
  toolboxIntro: string;
  starredOnly: string;
  unsorted: string;
  newSectionPlaceholder: string;
  addSection: string;
  rename: string;
  save: string;
  deleteLabel: string;
  confirmDelete: string;
  moveTo: string;
  pinLabel: string;
  unpinLabel: string;
  starLabel: string;
  unstarLabel: string;
  lockedTitle: string;
  lockedText: string;
  // end of day
  eodTitle: string;
  eodConfirmIntro: (done: number, total: number) => string;
  eodConfirmJoules: (base: number, mult: number, total: number) => string;
  eodKeepGoing: string;
  eodEnd: string;
  eodTapEnvelope: string;
  eodJoulesCollected: (n: number) => string;
  eodMultiplier: (mult: number) => string;
  eodGauge: (into: number, need: number) => string;
  eodLevelUp: (level: number) => string;
  eodTapChest: string;
  eodRewardUnlocked: string;
  eodPlaceholderReward: string;
  eodToolUnlocked: (name: string) => string;
  eodNext: string;
  eodDone: string;
  eodEmptyDay: string;
  // me
  meTitle: string;
  totalJoules: string;
  lifetimeEarned: string;
  lifetimeSpent: string;
  starsCaught: string;
  rewardsTitle: string;
  rewardsEmpty: string;
  rewardWaiting: string;
  settingsTitle: string;
  testerNote: string;
  settingFast: string;
  settingFastHelp: string;
  settingIgnore: string;
  settingIgnoreHelp: string;
  settingCombine: string;
  settingCombineHelp: string;
  settingNewDay: string;
  settingNewDayHelp: string;
  settingReset: string;
  settingResetConfirm: string;
  skinLabel: string;
}

export interface SkinVisuals {
  Envelope: ComponentType<{ open: boolean }>;
  Chest: ComponentType<{ open: boolean }>;
  Jar: ComponentType<{ count: number }>;
  Wand: ComponentType<{ charge: number }>;
}

export interface Skin {
  id: string;
  /** shown in the skin picker (picker only appears when 2+ skins exist) */
  name: string;
  /** CSS custom properties applied to the page root: colours, fonts, background */
  theme: Record<string, string>;
  /** tab bar icons (emoji or any short text; swap for your own art later) */
  icons: {
    today: string;
    toolbox: string;
    jar: string;
    me: string;
    stardust: string;
    joule: string;
    wand: string;
    star: string;
    level: string;
    pin: string;
    starTool: string;
    locked: string;
    info: string;
  };
  labels: Labels;
  steps: Record<StepId, StepCopy>;
  rewards: Record<RewardType, { title: string; description: string; icon: string }>;
  tools: Record<string, { name: string; description: string; icon: string }>;
  visuals: SkinVisuals;
}
