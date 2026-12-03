import { describe, expect, it } from 'vitest';
import { defaultPrefs, effectiveQuiet, isTime, normalisePrefs } from './prefs';

describe('reminder prefs', () => {
  it('an old save (no day start, no onboarded flag) loads: onboarding will show, nothing breaks', () => {
    const p = normalisePrefs({ enabled: true, quietStart: 21, quietEnd: 7, bellsOff: ['elixir'] });
    expect(p).toEqual({ enabled: true, quietStart: 21, quietEnd: 7, bellsOff: ['elixir'], dayStart: null, dayEnd: null, onboarded: false });
  });
  it('rejects junk times', () => {
    expect(normalisePrefs({ dayStart: '8am', dayEnd: '99:99' })).toMatchObject({ dayStart: null, dayEnd: null });
    expect(isTime('08:00')).toBe(true);
    expect(isTime('24:00')).toBe(false);
  });
  it('day start/end drive the quiet hours sent to the backend; manual hours otherwise', () => {
    expect(effectiveQuiet({ ...defaultPrefs, dayStart: '07:30', dayEnd: '21:45' })).toEqual({ start: 21, end: 7 });
    expect(effectiveQuiet({ ...defaultPrefs, quietStart: 23, quietEnd: 6 })).toEqual({ start: 23, end: 6 });
  });
  it('skipping onboarding keeps the day unset (no morning message)', () => {
    const p = { ...defaultPrefs, onboarded: true };
    expect(p.dayStart).toBeNull();
  });
});
