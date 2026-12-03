// Reminder preferences live on this device (separate from game state, skin-agnostic).
export interface NotifyPrefs {
  enabled: boolean;
  quietStart: number; // local hour 0-23 (used when "my day" is not set)
  quietEnd: number;
  /** card ids whose bell is switched OFF (default: every card has its bell on) */
  bellsOff: string[];
  /** 'HH:MM' when the user's day starts (morning message + first hourly reminder). null = not set */
  dayStart: string | null;
  /** 'HH:MM' when the day ends (no reminders after). null = not set */
  dayEnd: string | null;
  /** first-run questions answered or skipped */
  onboarded: boolean;
}
export const DEFAULT_DAY_START = '08:00';
export const DEFAULT_DAY_END = '22:00';
export const defaultPrefs: NotifyPrefs = { enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: null, dayEnd: null, onboarded: false };
const KEY = 'stardust-quest-notify-v1';
export const PREFS_EVENT = 'stardust-quest-prefs';

export const isTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const hourOf = (t: string) => Number(t.slice(0, 2));

/** Quiet hours the backend uses: the user's day when set (quiet from day end to day start), else the manual hours. */
export function effectiveQuiet(p: NotifyPrefs): { start: number; end: number } {
  if (p.dayStart && p.dayEnd) return { start: hourOf(p.dayEnd), end: hourOf(p.dayStart) };
  return { start: p.quietStart, end: p.quietEnd };
}

/** Normalise anything read from storage, so saves from older builds still load. */
export function normalisePrefs(d: Record<string, unknown> | null | undefined): NotifyPrefs {
  if (!d || typeof d !== 'object') return { ...defaultPrefs };
  return {
    enabled: d.enabled !== false,
    quietStart: Number.isInteger(d.quietStart) ? (d.quietStart as number) : 22,
    quietEnd: Number.isInteger(d.quietEnd) ? (d.quietEnd as number) : 8,
    bellsOff: Array.isArray(d.bellsOff) ? d.bellsOff.filter((x: unknown): x is string => typeof x === 'string') : [],
    dayStart: isTime(d.dayStart) ? d.dayStart : null,
    dayEnd: isTime(d.dayEnd) ? d.dayEnd : null,
    onboarded: d.onboarded === true,
  };
}

export function loadPrefs(): NotifyPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? normalisePrefs(JSON.parse(raw)) : { ...defaultPrefs };
  } catch {
    return { ...defaultPrefs };
  }
}
export function savePrefs(p: NotifyPrefs) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ }
  try { window.dispatchEvent(new Event(PREFS_EVENT)); } catch { /* no window in tests */ }
}
export const hourLabel = (h: number) => `${String(h).padStart(2, '0')}:00`;
