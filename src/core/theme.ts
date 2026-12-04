import { DAY_STARTS_HOUR, NIGHT_STARTS_HOUR } from './rules';
import type { SunWindow } from './sun';
import type { ThemeMode, ThemeOverride } from './types';

export type ThemeClock = number | { hour: number; minute?: number };

export const THEME_OVERRIDES = ['auto', 'day', 'night'] as const;

/** Older or partial saves without a valid choice fall back to Auto. */
export function coerceThemeOverride(v: unknown): ThemeOverride {
  return v === 'day' || v === 'night' || v === 'auto' ? v : 'auto';
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function minutesSinceMidnight(t: string | null | undefined): number | null {
  const m = typeof t === 'string' ? t.match(TIME) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function clockMinutes(at: ThemeClock): number {
  return typeof at === 'number' ? at * 60 : at.hour * 60 + (at.minute ?? 0);
}

/** True when `minutes` is in [start, end), wrapping midnight if start > end. start === end means the whole day. */
export function inDayWindow(minutes: number, start: number, end: number): boolean {
  if (start === end) return true;
  return start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
}

/**
 * Day or night look for the phone's local time, unless the user forces one.
 * Auto is day from sunrise to sunset; if sun times are missing (polar day/night), 6:00–18:00.
 */
export function resolveThemeMode(at: ThemeClock, override: ThemeOverride = 'auto', sun?: SunWindow | null): ThemeMode {
  const choice = coerceThemeOverride(override);
  if (choice !== 'auto') return choice;
  const from = sun ? sun.sunrise : DAY_STARTS_HOUR * 60;
  const to = sun ? sun.sunset : NIGHT_STARTS_HOUR * 60;
  return inDayWindow(clockMinutes(at), from, to) ? 'day' : 'night';
}
