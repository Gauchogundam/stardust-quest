// NOAA-style sunrise and sunset, computed on the device (no network).
// Ported from the NOAA Solar Calculator (https://gml.noaa.gov/grad/solcalc/):
// refraction-adjusted zenith 90.833°, equation of time and declination from
// Julian centuries, then one refinement pass at the first-pass UTC time.

export interface SunWindow {
  /** Minutes from local midnight, 0–1439 after rounding. */
  sunrise: number;
  sunset: number;
}

export interface SunInput {
  year: number;
  month: number; // 1–12
  day: number;
  lat: number;
  lon: number; // east positive, west negative
  /** Signed minutes from UTC (America/Regina is -360). */
  utcOffsetMinutes: number;
}

const ZENITH_DEG = 90.833;

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

function julianDay(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

const julianCenturies = (jd: number) => (jd - 2451545.0) / 36525.0;

function geomMeanLongSun(t: number): number {
  const L0 = 280.46646 + t * (36000.76983 + 0.0003032 * t);
  return ((L0 % 360) + 360) % 360;
}

function geomMeanAnomalySun(t: number): number {
  return 357.52911 + t * (35999.05029 - 0.0001537 * t);
}

function eccentricityEarthOrbit(t: number): number {
  return 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
}

function sunEqOfCenter(t: number): number {
  const m = rad(geomMeanAnomalySun(t));
  return Math.sin(m) * (1.914602 - t * (0.004817 + 0.000014 * t))
    + Math.sin(2 * m) * (0.019993 - 0.000101 * t)
    + Math.sin(3 * m) * 0.000289;
}

function sunApparentLong(t: number): number {
  const trueLong = geomMeanLongSun(t) + sunEqOfCenter(t);
  const omega = 125.04 - 1934.136 * t;
  return trueLong - 0.00569 - 0.00478 * Math.sin(rad(omega));
}

function meanObliquityOfEcliptic(t: number): number {
  const seconds = 21.448 - t * (46.815 + t * (0.00059 - t * 0.001813));
  return 23 + (26 + seconds / 60) / 60;
}

function obliquityCorrection(t: number): number {
  const e0 = meanObliquityOfEcliptic(t);
  const omega = 125.04 - 1934.136 * t;
  return e0 + 0.00256 * Math.cos(rad(omega));
}

function sunDeclination(t: number): number {
  const e = rad(obliquityCorrection(t));
  const lambda = rad(sunApparentLong(t));
  return deg(Math.asin(Math.sin(e) * Math.sin(lambda)));
}

function equationOfTime(t: number): number {
  const epsilon = rad(obliquityCorrection(t));
  const l0 = rad(geomMeanLongSun(t));
  const e = eccentricityEarthOrbit(t);
  const m = rad(geomMeanAnomalySun(t));
  const y = Math.tan(epsilon / 2);
  const Etime = y * y * Math.sin(2 * l0)
    - 2 * e * Math.sin(m)
    + 4 * e * y * y * Math.sin(m) * Math.cos(2 * l0)
    - 0.5 * y * y * y * y * Math.sin(4 * l0)
    - 1.25 * e * e * Math.sin(2 * m);
  return deg(Etime) * 4;
}

/** Hour angle of sunrise in degrees, or null when the sun does not rise or set. */
function hourAngleSunrise(lat: number, declDeg: number): number | null {
  const arg = Math.cos(rad(ZENITH_DEG)) / (Math.cos(rad(lat)) * Math.cos(rad(declDeg)))
    - Math.tan(rad(lat)) * Math.tan(rad(declDeg));
  if (arg < -1 || arg > 1 || Number.isNaN(arg)) return null;
  return deg(Math.acos(arg));
}

/** UTC minutes past midnight, or null at the poles when there is no rise/set. */
function sunriseSetUtc(rise: boolean, jd: number, lat: number, lon: number): number | null {
  const t = julianCenturies(jd);
  const ha = hourAngleSunrise(lat, sunDeclination(t));
  if (ha == null) return null;
  const delta = lon + (rise ? ha : -ha);
  return 720 - 4 * delta - equationOfTime(t);
}

function wrapMinutes(min: number): number {
  return ((Math.round(min) % 1440) + 1440) % 1440;
}

/**
 * Official sunrise and sunset for a civil date at lat/lon, in local minutes.
 * Returns null when the sun does not rise or set (polar day or night).
 */
export function sunTimes(input: SunInput): SunWindow | null {
  const { year, month, day, lat, lon, utcOffsetMinutes } = input;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const jd = julianDay(year, month, day);
  const tzHours = utcOffsetMinutes / 60;
  const one = (rise: boolean): number | null => {
    const first = sunriseSetUtc(rise, jd, lat, lon);
    if (first == null) return null;
    const refined = sunriseSetUtc(rise, jd + first / 1440, lat, lon);
    if (refined == null) return null;
    return refined + tzHours * 60;
  };
  const sunrise = one(true);
  const sunset = one(false);
  if (sunrise == null || sunset == null) return null;
  return { sunrise: wrapMinutes(sunrise), sunset: wrapMinutes(sunset) };
}

export function sunTimesForDate(date: Date, lat: number, lon: number): SunWindow | null {
  return sunTimes({
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    lat,
    lon,
    utcOffsetMinutes: -date.getTimezoneOffset(),
  });
}

/** 12-hour clock, e.g. "4:57 PM". */
export function formatSunTime(minutes: number): string {
  const x = wrapMinutes(minutes);
  const h24 = Math.floor(x / 60);
  const m = x % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** Milliseconds from `now` until the next local sunrise or sunset, plus a tiny slack so the clock has ticked over. */
export function msUntilNextSunEvent(now: Date, sun: SunWindow): number {
  const current = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60 + now.getMilliseconds() / 60_000;
  const later = [sun.sunrise, sun.sunset, sun.sunrise + 1440, sun.sunset + 1440];
  const next = later.filter((t) => t > current + 0.01).sort((a, b) => a - b)[0] ?? sun.sunrise + 1440;
  return Math.max(50, (next - current) * 60_000 + 50);
}
