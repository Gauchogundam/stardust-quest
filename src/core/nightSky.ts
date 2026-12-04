// Bedtime ritual after "End my day": a calm night sky (CSS/SVG in the UI) and this exact line.
// Optional tone is synthesized in the feedback layer (no recordings, no AI audio) and respects mute.

export const STAR_MEMORY_LINE = 'Pick a star memory and hold that thought while you fall asleep.';

/** One synthesized note: frequency in Hz, start offset and length in seconds. */
export interface NightNote { f: number; at: number; len: number }

/**
 * A very soft two-note hush (lower and longer than the step/letter chimes).
 * Volume is applied by the player; there is no buzz and no sparkle.
 */
export const NIGHT_TONE: { notes: NightNote[]; gain: number } = {
  notes: [
    { f: 329.63, at: 0, len: 1.6 }, // E4
    { f: 392.0, at: 0.55, len: 2.0 }, // G4
  ],
  gain: 0.05,
};

/** Fixed starfield so the sky does not jump between renders (and screenshots stay stable). */
export interface SkyStar {
  x: number;
  y: number;
  r: number;
  delay: number;
  duration: number;
  drift?: boolean;
}

export const NIGHT_STARS: SkyStar[] = [
  { x: 24, y: 8, r: 1.1, delay: 0.1, duration: 4.2 },
  { x: 48, y: 6, r: 0.8, delay: 0.6, duration: 5.1 },
  { x: 72, y: 11, r: 1.3, delay: 0.2, duration: 3.8, drift: true },
  { x: 88, y: 7, r: 0.7, delay: 1.0, duration: 4.6 },
  { x: 12, y: 16, r: 0.9, delay: 0.4, duration: 5.4 },
  { x: 36, y: 18, r: 1.4, delay: 0.15, duration: 4.0 },
  { x: 61, y: 15, r: 0.8, delay: 0.9, duration: 3.6 },
  { x: 81, y: 20, r: 1.2, delay: 0.3, duration: 4.8, drift: true },
  { x: 7, y: 28, r: 0.7, delay: 1.2, duration: 5.0 },
  { x: 22, y: 32, r: 1.0, delay: 0.5, duration: 3.9 },
  { x: 43, y: 27, r: 0.8, delay: 0.8, duration: 4.4 },
  { x: 67, y: 30, r: 1.5, delay: 0.2, duration: 5.2 },
  { x: 92, y: 26, r: 0.9, delay: 0.7, duration: 3.7 },
  { x: 15, y: 42, r: 1.1, delay: 0.35, duration: 4.1, drift: true },
  { x: 31, y: 38, r: 0.7, delay: 1.1, duration: 5.5 },
  { x: 55, y: 41, r: 1.3, delay: 0.25, duration: 4.7 },
  { x: 78, y: 37, r: 0.8, delay: 0.95, duration: 3.5 },
  { x: 96, y: 44, r: 1.0, delay: 0.45, duration: 4.9 },
  { x: 9, y: 54, r: 0.8, delay: 0.65, duration: 5.3 },
  { x: 27, y: 50, r: 1.2, delay: 0.18, duration: 4.3 },
  { x: 49, y: 56, r: 0.7, delay: 1.05, duration: 3.8 },
  { x: 70, y: 52, r: 1.1, delay: 0.4, duration: 4.6, drift: true },
  { x: 86, y: 58, r: 0.9, delay: 0.75, duration: 5.0 },
  { x: 18, y: 66, r: 1.0, delay: 0.3, duration: 4.2 },
  { x: 40, y: 62, r: 0.8, delay: 0.85, duration: 3.9 },
  { x: 63, y: 68, r: 1.4, delay: 0.2, duration: 5.1 },
  { x: 84, y: 64, r: 0.7, delay: 1.15, duration: 4.5 },
  { x: 6, y: 74, r: 0.9, delay: 0.55, duration: 4.8 },
  { x: 33, y: 78, r: 1.1, delay: 0.12, duration: 3.6, drift: true },
  { x: 58, y: 75, r: 0.8, delay: 0.9, duration: 5.4 },
  { x: 91, y: 80, r: 1.2, delay: 0.28, duration: 4.0 },
  { x: 46, y: 86, r: 0.7, delay: 0.7, duration: 4.4 },
  { x: 74, y: 88, r: 1.0, delay: 0.38, duration: 5.2 },
  { x: 14, y: 90, r: 0.8, delay: 1.0, duration: 3.7 },
];

/** Falling star path, in the same 100×100 viewBox as the starfield. */
export const FALLING_STAR = { x1: 78, y1: 10, x2: 28, y2: 42 };

