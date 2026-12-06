import { describe, expect, it } from 'vitest';
import { defaultPrefs } from './prefs';
import { starJarMoved, starJarReminderLabel, starJarReminderMinutes } from './starJar';

describe('Star Jar reminder on Me', () => {
  it('shows 8:00 PM by default and with a normal day', () => {
    expect(starJarReminderLabel(defaultPrefs)).toBe('8:00 PM');
    expect(starJarReminderLabel({ ...defaultPrefs, dayStart: '08:00', dayEnd: '22:00' })).toBe('8:00 PM');
    expect(starJarMoved({ ...defaultPrefs, dayStart: '08:00', dayEnd: '22:00' })).toBe(false);
  });
  it('shows the earlier time when the day ends before 8:30 PM', () => {
    const p = { ...defaultPrefs, dayStart: '07:00', dayEnd: '19:00' };
    expect(starJarReminderMinutes(p)).toBe(18 * 60 + 30);
    expect(starJarReminderLabel(p)).toBe('6:30 PM');
    expect(starJarMoved(p)).toBe(true);
  });
  it('shows Off when the Star Jar bell is off', () => {
    expect(starJarReminderLabel({ ...defaultPrefs, bellsOff: ['starjar'] })).toBe('Off');
  });
});
