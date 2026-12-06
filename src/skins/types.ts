// The contract every skin implements. A skin = look + words. It never contains game rules.
import type { ComponentType } from 'react';
import type { RewardType, StepId, ThemeMode, Version } from '../core/types';

/** A line of wording Katja can replace. sample: true shows a Sample badge in the app. */
export interface SampleText {
  text: string;
  sample: boolean;
}

export interface StepCopy {
  name: string;
  icon: string;
  /** short description shown right under the title */
  summary: string;
  summarySample?: boolean;
  /** what each version asks for (short, long, then the ones that unlock with level) */
  versions: Record<Version, SampleText>;
  /** the expandable 'More' explanation, in two parts */
  more: { science: SampleText; energetic: SampleText };
  /** movement only: names of the routine's moves */
  moves?: SampleText[];
}

export interface Labels {
  appName: string;
  tagline: string;
  tabToday: string;
  tabToolbox: string;
  tabJar: string;
  tabMe: string;
  tabStory: string;
  storyTitle: string;
  storyIntro: string;
  storyEmpty: string;
  storyEarlier: string;
  storyLockedInScene: (n: number) => string;
  storyLockedLater: (n: number) => string;
  storyLockedTotal: (n: number) => string;
  storyMoreComing: string;
  todayTitle: string;
  todayProgress: (done: number, total: number) => string;
  stardustName: string;
  jouleName: string;
  levelName: string;
  energyLabel: string;
  wandLabel: string;
  multiplierOn: string;
  multiplierOff: string;
  doTool: string;
  toolDone: string;
  endMyDay: string;
  dayCompleteBanner: string;
  dayCompleteDone: string;
  openRewards: string;
  chooseVersion: string;
  versionLocked: string;
  versionName: (v: Version) => string;
  versionUnlocksAt: (level: number) => string;
  moreButton: string;
  lessButton: string;
  scienceTitle: string;
  energeticTitle: string;
  stardustMini: string;
  wandLit: string;
  extraTag: string;
  spellChosenTitle: string;
  spellNone: string;
  spellAddEdit: string;
  spellPickBanner: (n: number, max: number) => string;
  spellPickDone: string;
  spellChoose: string;
  spellChosen: string;
  spellSwap: string;
  spellSwapTitle: string;
  spellSwapHint: string;
  spellUse: string;
  pillAll: string;
  pillStarred: string;
  pillLocked: string;
  newSection: string;
  noToolsHere: string;
  howToTitle: string;
  pinEveryDay: string;
  unpinEveryDay: string;
  addToToday: string;
  removeFromToday: string;
  lockedDetail: string;
  sectionLabel: string;
  settingTheme: string;
  settingThemeHelp: string;
  themeAuto: string;
  themeDay: string;
  themeNight: string;
  themeNowDay: string;
  themeNowNight: string;
  themeAutoSunset: (time: string) => string;
  themeAutoPolar: string;
  themeLocationWhy: string;
  themeLocationShare: string;
  themeLocationApprox: string;
  themeLocationDenied: string;
  begin: string;
  stepDone: string;
  earned: (base: number, mult: number, total: number) => string;
  markDone: string; // finish a step whose goal is met
  markAsDone: string; // "Mark as done": did it outside the app
  markAsDoneHint: string;
  undo: string;
  undoHint: string;
  undoToast: (name: string) => string;
  versionSwitchNote: string;
  energyPopupTitle: string;
  energyPopupBody: string;
  wandPopupTitle: string;
  wandPopupBody: string;
  popupClose: string;
  musicPick: string;
  musicPlay: string;
  musicPause: string;
  musicNowPlaying: string;
  musicChoose: string;
  musicCreditsTitle: string;
  musicCreditsIntro: string;
  yourDayTitle: string;
  yourDayHelp: string;
  dayStartLabel: string;
  dayEndLabel: string;
  daySetButton: string;
  dayClearButton: string;
  dayNotSet: string;
  obWelcomeTitle: string;
  obWelcomeBody: string;
  obStartTitle: string;
  obStartHelp: string;
  obEndTitle: string;
  obEndHelp: string;
  obRemindTitle: string;
  obRemindBody: string;
  obNext: string;
  obBack: string;
  obLater: string;
  redoSetup: string;
  redoSetupHelp: string;
  obFinish: string;
  obTurnOn: string;
  close: string;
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
  wandHint: string;
  chargeStart: string;
  chargePause: string;
  chargeResume: string;
  wandFull: string;
  // elixir
  waterLabel: string;
  foodLabel: string;
  // transformation
  // spell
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
  eodToolUnlocked: (name: string) => string;
  eodNext: string;
  eodDone: string;
  eodEmptyDay: string;
  eodStarMemory: string;
  eodNightContinue: string;
  /** morning sunrise scene */
  morningLine: string;
  morningSkip: string;
  settingReplaySunrise: string;
  settingReplaySunriseHelp: string;
  // me
  meTitle: string;
  totalJoules: string;
  lifetimeEarned: string;
  starsCaught: string;
  rewardsTitle: string;
  rewardsEmpty: string;
  rewardWaiting: string;
  settingsTitle: string;
  testerNote: string;
  settingFast: string;
  settingFastHelp: string;
  settingCombine: string;
  settingCombineHelp: string;
  settingNewDay: string;
  settingNewDayHelp: string;
  settingRewindStory: string;
  settingRewindStoryHelp: string;
  settingRewindStoryConfirm: string;
  settingReset: string;
  settingResetConfirm: string;
  skinLabel: string;
}

export interface SkinVisuals {
  Envelope: ComponentType<{ open: boolean }>;
  Chest: ComponentType<{ open: boolean }>;
  Jar: ComponentType<{ count: number }>;
  /** small icon at the top of Today that lights up when the wand is full */
  WandBadge: ComponentType<{ lit: boolean }>;
  /** decorative backdrop behind every screen (sun scene by day, moon and line art by night) */
  Scene: ComponentType<{ mode: ThemeMode }>;
  Wand: ComponentType<{ charge: number }>;
}

export interface Skin {
  id: string;
  /** shown in the skin picker (picker only appears when 2+ skins exist) */
  name: string;
  /** CSS custom properties applied to the page root, one set per look: colours, fonts, background */
  themes: Record<ThemeMode, Record<string, string>>;
  /** tab bar icons (emoji or any short text; swap for your own art later) */
  icons: {
    today: string;
    toolbox: string;
    jar: string;
    me: string;
    story: string;
    stardust: string;
    joule: string;
    wand: string;
    star: string;
    level: string;
    pin: string;
    starTool: string;
    locked: string;
  };
  labels: Labels;
  steps: Record<StepId, StepCopy>;
  rewards: Record<RewardType, { title: string; description: string; icon: string }>;
  tools: Record<string, { name: string; description: string; howTo: string; icon: string }>;
  visuals: SkinVisuals;
}
