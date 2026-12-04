import { describe, expect, it } from 'vitest';
import { DAY_STARTS_HOUR, NIGHT_STARTS_HOUR, coerceThemeOverride, inDayWindow, minutesSinceMidnight, resolveThemeMode } from '.';

describe('theme helpers', () => {
  it('coerces a missing or invalid theme choice to Auto', () => {
    expect(coerceThemeOverride(undefined)).toBe('auto');
    expect(coerceThemeOverride(null)).toBe('auto');
    expect(coerceThemeOverride('')).toBe('auto');
    expect(coerceThemeOverride('Day')).toBe('auto');
    expect(coerceThemeOverride('auto')).toBe('auto');
    expect(coerceThemeOverride('day')).toBe('day');
    expect(coerceThemeOverride('night')).toBe('night');
  });

  it('without sun times, Auto uses 6:00-18:00', () => {
    expect(DAY_STARTS_HOUR).toBe(6);
    expect(NIGHT_STARTS_HOUR).toBe(18);
    expect(resolveThemeMode({ hour: 21, minute: 5 })).toBe('night');
    expect(resolveThemeMode({ hour: 21, minute: 5 }, 'auto', null)).toBe('night');
    expect(resolveThemeMode(12, 'auto')).toBe('day');
    expect(resolveThemeMode(6, 'auto')).toBe('day');
    expect(resolveThemeMode(18, 'auto')).toBe('night');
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
