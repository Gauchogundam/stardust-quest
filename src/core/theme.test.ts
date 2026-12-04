import { describe, expect, it } from 'vitest';
import {
  DAY_STARTS_HOUR, NIGHT_STARTS_HOUR, coerceThemeOverride, inDayWindow, minutesSinceMidnight, resolveThemeMode,
} from '.';

const AT_2105 = { hour: 21, minute: 5 };

describe('Auto day/night theme', () => {
  it('coerces a missing or invalid theme choice to Auto', () => {
    expect(coerceThemeOverride(undefined)).toBe('auto');
    expect(coerceThemeOverride(null)).toBe('auto');
    expect(coerceThemeOverride('')).toBe('auto');
    expect(coerceThemeOverride('Day')).toBe('auto');
    expect(coerceThemeOverride('auto')).toBe('auto');
    expect(coerceThemeOverride('day')).toBe('day');
    expect(coerceThemeOverride('night')).toBe('night');
  });

  it('fallback 6:00-18:00 is night at 21:05', () => {
    expect(DAY_STARTS_HOUR).toBe(6);
    expect(NIGHT_STARTS_HOUR).toBe(18);
    expect(resolveThemeMode(AT_2105)).toBe('night');
    expect(resolveThemeMode(AT_2105, 'auto', {})).toBe('night');
    expect(resolveThemeMode(AT_2105, 'auto', { dayStart: '08:00' })).toBe('night'); // incomplete window
  });

  it('at 21:05 Auto is still day when the day ends at 22:00 or later', () => {
    // Onboarding / default My day end is 22:00, so 9:05 PM is still day.
    expect(resolveThemeMode(AT_2105, 'auto', { dayStart: '08:00', dayEnd: '22:00' })).toBe('day');
    expect(resolveThemeMode(AT_2105, 'auto', { dayStart: '08:00', dayEnd: '23:00' })).toBe('day');
    expect(resolveThemeMode({ hour: 21, minute: 59 }, 'auto', { dayStart: '08:00', dayEnd: '22:00' })).toBe('day');
    expect(resolveThemeMode({ hour: 22, minute: 0 }, 'auto', { dayStart: '08:00', dayEnd: '22:00' })).toBe('night');
  });

  it('at 21:05 Auto is night when the day already ended', () => {
    expect(resolveThemeMode(AT_2105, 'auto', { dayStart: '08:00', dayEnd: '21:00' })).toBe('night');
    expect(resolveThemeMode(AT_2105, 'auto', { dayStart: '08:00', dayEnd: '21:05' })).toBe('night');
    expect(resolveThemeMode({ hour: 21, minute: 4 }, 'auto', { dayStart: '08:00', dayEnd: '21:05' })).toBe('day');
  });

  it('a day end after midnight (01:00) wraps, and 21:05 is still day', () => {
    const wrap = { dayStart: '08:00', dayEnd: '01:00' };
    expect(resolveThemeMode(AT_2105, 'auto', wrap)).toBe('day');
    expect(resolveThemeMode({ hour: 23, minute: 59 }, 'auto', wrap)).toBe('day');
    expect(resolveThemeMode({ hour: 0, minute: 30 }, 'auto', wrap)).toBe('day');
    expect(resolveThemeMode({ hour: 1, minute: 0 }, 'auto', wrap)).toBe('night');
    expect(resolveThemeMode({ hour: 7, minute: 59 }, 'auto', wrap)).toBe('night');
    expect(resolveThemeMode({ hour: 8, minute: 0 }, 'auto', wrap)).toBe('day');
  });

  it('forced Day or Night wins over the clock and the day window', () => {
    expect(resolveThemeMode(AT_2105, 'day', { dayStart: '08:00', dayEnd: '18:00' })).toBe('day');
    expect(resolveThemeMode(AT_2105, 'night', { dayStart: '08:00', dayEnd: '22:00' })).toBe('night');
  });

  it('parses HH:MM minutes and rejects unpadded or out-of-range times', () => {
    expect(minutesSinceMidnight('08:00')).toBe(8 * 60);
    expect(minutesSinceMidnight('21:05')).toBe(21 * 60 + 5);
    expect(minutesSinceMidnight('00:00')).toBe(0);
    expect(minutesSinceMidnight('23:59')).toBe(23 * 60 + 59);
    expect(minutesSinceMidnight('8:00')).toBeNull();
    expect(minutesSinceMidnight('24:00')).toBeNull();
    expect(minutesSinceMidnight('22:00:00')).toBeNull();
    expect(minutesSinceMidnight(null)).toBeNull();
  });

  it('inDayWindow wraps when start is after end, and start === end is the whole day', () => {
    expect(inDayWindow(21 * 60 + 5, 8 * 60, 1 * 60)).toBe(true);
    expect(inDayWindow(30, 8 * 60, 1 * 60)).toBe(true);
    expect(inDayWindow(1 * 60, 8 * 60, 1 * 60)).toBe(false);
    expect(inDayWindow(12 * 60, 8 * 60, 8 * 60)).toBe(true);
  });
});
