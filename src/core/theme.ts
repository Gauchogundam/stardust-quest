import { DAY_STARTS_HOUR, NIGHT_STARTS_HOUR } from './rules';
import type { ThemeMode, ThemeOverride } from './types';

/** Optional window for Auto: the user's day start/end ('HH:MM'). Both must be set or the 6:00–18:00 fallback is used. */
export interface ThemeWindow {
  dayStart?: string | null;
  dayEnd?: string | null;
}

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
 * Auto uses the user's day start→end when both are set, otherwise 6:00–18:00.
 */
export function resolveThemeMode(at: ThemeClock, override: ThemeOverride = 'auto', window: ThemeWindow = {}): ThemeMode {
  const choice = coerceThemeOverride(override);
  if (choice !== 'auto') return choice;
  const start = minutesSinceMidnight(window.dayStart);
  const end = minutesSinceMidnight(window.dayEnd);
  const from = start !== null && end !== null ? start : DAY_STARTS_HOUR * 60;
  const to = start !== null && end !== null ? end : NIGHT_STARTS_HOUR * 60;
  return inDayWindow(clockMinutes(at), from, to) ? 'day' : 'night';
}
