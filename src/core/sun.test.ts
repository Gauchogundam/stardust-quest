import { describe, expect, it } from 'vitest';
import {
  REGINA, formatSunTime, locationFromTimeZone, parseGeoCache, resolveThemeMode, roundCoord, sunTimes,
} from '.';

/** timeanddate / NOAA references for Regina, SK, 3 Dec 2026: sunrise ~8:39–8:40 am, sunset 4:56 pm local. */
const REGINA_2026_12_03 = { year: 2026, month: 12, day: 3, lat: REGINA.lat, lon: REGINA.lon, utcOffsetMinutes: -360 };
const REF_SUNSET = 16 * 60 + 56; // 4:56 PM
const REF_SUNRISE = 8 * 60 + 39; // 8:39 AM

describe('sunrise and sunset (NOAA)', () => {
  it('Regina on 3 Dec 2026 matches published sunset within a few minutes', () => {
    const sun = sunTimes(REGINA_2026_12_03);
    expect(sun).not.toBeNull();
    expect(Math.abs(sun!.sunset - REF_SUNSET)).toBeLessThanOrEqual(5);
    expect(Math.abs(sun!.sunrise - REF_SUNRISE)).toBeLessThanOrEqual(5);
    // Recorded value for the report: rounded Regina coords, America/Regina (UTC-6, no DST).
    expect(formatSunTime(sun!.sunset)).toMatch(/PM$/);
    expect(formatSunTime(sun!.sunrise)).toMatch(/AM$/);
  });

  it('Auto is night after sunset and day after sunrise in Regina on 3 Dec 2026', () => {
    const sun = sunTimes(REGINA_2026_12_03)!;
    expect(resolveThemeMode({ hour: 16, minute: 0 }, 'auto', sun)).toBe('day');
    expect(resolveThemeMode({ hour: 21, minute: 5 }, 'auto', sun)).toBe('night');
    expect(resolveThemeMode({ hour: 23, minute: 0 }, 'auto', sun)).toBe('night');
    expect(resolveThemeMode({ hour: 0, minute: 10 }, 'auto', sun)).toBe('night');
    expect(resolveThemeMode({ hour: 8, minute: 0 }, 'auto', sun)).toBe('night');
    expect(resolveThemeMode({ hour: 12, minute: 0 }, 'auto', sun)).toBe('day');
    // At the exact sunset minute, night begins.
    const sunsetH = Math.floor(sun.sunset / 60);
    const sunsetM = sun.sunset % 60;
    expect(resolveThemeMode({ hour: sunsetH, minute: sunsetM }, 'auto', sun)).toBe('night');
    const justBefore = sun.sunset - 1;
    expect(resolveThemeMode({ hour: Math.floor(justBefore / 60), minute: justBefore % 60 }, 'auto', sun)).toBe('day');
  });

  it('falls back to 6:00-18:00 when the sun does not rise or set (polar day or night)', () => {
    const polarDay = sunTimes({ year: 2026, month: 6, day: 21, lat: 78, lon: 0, utcOffsetMinutes: 0 });
    const polarNight = sunTimes({ year: 2026, month: 12, day: 21, lat: 78, lon: 0, utcOffsetMinutes: 0 });
    expect(polarDay).toBeNull();
    expect(polarNight).toBeNull();
    expect(resolveThemeMode({ hour: 12, minute: 0 }, 'auto', polarDay)).toBe('day');
    expect(resolveThemeMode({ hour: 21, minute: 5 }, 'auto', polarNight)).toBe('night');
    expect(resolveThemeMode({ hour: 5, minute: 59 }, 'auto', null)).toBe('night');
    expect(resolveThemeMode({ hour: 6, minute: 0 }, 'auto', null)).toBe('day');
    expect(resolveThemeMode({ hour: 18, minute: 0 }, 'auto', null)).toBe('night');
  });

  it('forced Day or Night still wins over sunrise and sunset', () => {
    const sun = sunTimes(REGINA_2026_12_03)!;
    expect(resolveThemeMode({ hour: 21, minute: 5 }, 'day', sun)).toBe('day');
    expect(resolveThemeMode({ hour: 12, minute: 0 }, 'night', sun)).toBe('night');
  });
});

describe('location fallback', () => {
  it('America/Regina maps close to Regina, SK', () => {
    expect(locationFromTimeZone('America/Regina', -360)).toEqual({ lat: 50.4, lon: -104.6 });
  });

  it('an unknown time zone uses longitude from the UTC offset and a mid latitude', () => {
    const approx = locationFromTimeZone('Planet/Unknown', -360);
    expect(approx.lat).toBe(45);
    expect(approx.lon).toBe(-90);
  });

  it('rounds coordinates to one decimal and treats a denial cache as timezone fallback', () => {
    expect(roundCoord(50.45)).toBe(50.5);
    expect(roundCoord(-104.62)).toBe(-104.6);
    const denied = parseGeoCache({ lat: 50.4, lon: -104.6, source: 'timezone', asked: true });
    expect(denied).toEqual({ lat: 50.4, lon: -104.6, source: 'timezone', asked: true });
    expect(parseGeoCache({ lat: 99, lon: 0 })).toBeNull();
    expect(parseGeoCache(null)).toBeNull();
  });
});
