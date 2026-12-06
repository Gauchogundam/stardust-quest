// Morning sunrise scene: plays once, the first time the app is opened on a new local day.
// The art is CSS/SVG in the UI (no image files, no AI art). The line lives in sampleCopy.json for Katja.
import type { GameState } from './types';

/** Full scene length with motion (every phase 1.5x the first 4.2s version, plus a longer hold on the line), then a short fade out. */
export const SUNRISE_MS = 7000;
/** Reduced motion: a simple fade in, hold, fade out. */
export const SUNRISE_REDUCED_MS = 3500;
/** Fade out at the end (included in the lengths above). */
export const SUNRISE_FADE_MS = 600;

/** A soft rising three-note morning chime (synthesized, mute-aware in the UI). */
export const MORNING_TONE: { notes: { f: number; at: number; len: number }[]; gain: number } = {
  notes: [
    { f: 392.0, at: 0, len: 1.4 }, // G4
    { f: 493.88, at: 0.35, len: 1.5 }, // B4
    { f: 587.33, at: 0.7, len: 1.9 }, // D5
  ],
  gain: 0.05,
};

/**
 * Should the sunrise play now? Only once per local calendar date.
 * Reloads, End my day and the tester's new day all keep the same date, so none of them replay it.
 */
export function sunriseDue(s: GameState, today: string): boolean {
  return s.sunriseOn !== today;
}

/** Remember that today's sunrise has played (or was skipped on purpose, e.g. during first setup). */
export function markSunrise(s: GameState, today: string): GameState {
  return s.sunriseOn === today ? s : { ...s, sunriseOn: today };
}

/** Where the scene hands over: the morning visit when the character is at the door and not read yet. */
export function afterSunrise(s: GameState, visitIsOpen: boolean): 'visit' | 'today' {
  return visitIsOpen && !s.day.visit.seen ? 'visit' : 'today';
}
