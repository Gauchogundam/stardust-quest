// Reminder preferences live on this device (separate from game state, skin-agnostic).
export interface NotifyPrefs {
  enabled: boolean;
  quietStart: number; // local hour 0-23
  quietEnd: number;
  /** card ids whose bell is switched OFF (default: every card has its bell on) */
  bellsOff: string[];
}
export const defaultPrefs: NotifyPrefs = { enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [] };
const KEY = 'stardust-quest-notify-v1';

export function loadPrefs(): NotifyPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...defaultPrefs };
    const d = JSON.parse(raw);
    return {
      enabled: d.enabled !== false,
      quietStart: Number.isInteger(d.quietStart) ? d.quietStart : 22,
      quietEnd: Number.isInteger(d.quietEnd) ? d.quietEnd : 8,
      bellsOff: Array.isArray(d.bellsOff) ? d.bellsOff.filter((x: unknown) => typeof x === 'string') : [],
    };
  } catch {
    return { ...defaultPrefs };
  }
}
export function savePrefs(p: NotifyPrefs) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ }
}
export const hourLabel = (h: number) => `${String(h).padStart(2, '0')}:00`;
