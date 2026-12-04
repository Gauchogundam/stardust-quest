// Approximate coordinates when the user has not shared a location.
// America/Regina is pinned to Regina, SK; other known zones use a city in that zone;
// unknown zones use a mid latitude and a longitude from the UTC offset (15° per hour).

export interface Coords { lat: number; lon: number }
export type GeoSource = 'gps' | 'timezone';

export interface GeoCache {
  lat: number;
  lon: number;
  source: GeoSource;
  /** We already asked the browser for a location (granted or not). */
  asked: boolean;
}

export const GEO_KEY = 'stardust-quest-geo-v1';
export const GEO_EVENT = 'stardust-quest-geo';

/** Regina, SK, rounded to one decimal as used when the time zone is America/Regina. */
export const REGINA: Coords = { lat: 50.4, lon: -104.6 };

/** A short IANA time-zone → city table. Coordinates are rounded to one decimal. */
export const TZ_COORDS: Record<string, Coords> = {
  'America/Regina': REGINA,
  'America/Swift_Current': { lat: 50.3, lon: -107.8 },
  'America/Winnipeg': { lat: 49.9, lon: -97.1 },
  'America/Edmonton': { lat: 53.5, lon: -113.5 },
  'America/Calgary': { lat: 51.0, lon: -114.1 },
  'America/Vancouver': { lat: 49.3, lon: -123.1 },
  'America/Toronto': { lat: 43.7, lon: -79.4 },
  'America/Montreal': { lat: 45.5, lon: -73.6 },
  'America/Halifax': { lat: 44.6, lon: -63.6 },
  'America/St_Johns': { lat: 47.6, lon: -52.7 },
  'America/New_York': { lat: 40.7, lon: -74.0 },
  'America/Chicago': { lat: 41.9, lon: -87.6 },
  'America/Denver': { lat: 39.7, lon: -105.0 },
  'America/Los_Angeles': { lat: 34.1, lon: -118.2 },
  'America/Phoenix': { lat: 33.4, lon: -112.1 },
  'America/Anchorage': { lat: 61.2, lon: -149.9 },
  'America/Mexico_City': { lat: 19.4, lon: -99.1 },
  'America/Sao_Paulo': { lat: -23.6, lon: -46.6 },
  'Europe/London': { lat: 51.5, lon: -0.1 },
  'Europe/Paris': { lat: 48.9, lon: 2.3 },
  'Europe/Berlin': { lat: 52.5, lon: 13.4 },
  'Asia/Tokyo': { lat: 35.7, lon: 139.7 },
  'Asia/Shanghai': { lat: 31.2, lon: 121.5 },
  'Asia/Kolkata': { lat: 28.6, lon: 77.2 },
  'Australia/Sydney': { lat: -33.9, lon: 151.2 },
  'Pacific/Auckland': { lat: -36.8, lon: 174.8 },
  'Africa/Johannesburg': { lat: -26.2, lon: 28.0 },
  UTC: { lat: 51.5, lon: 0 },
};

export function roundCoord(n: number): number {
  return Math.round(n * 10) / 10;
}

const DEFAULT_LAT = 45;

/** Location for a time zone, or a mid-latitude guess from the UTC offset if the zone is unknown. */
export function locationFromTimeZone(tz: string | undefined, utcOffsetMinutes: number): Coords {
  if (tz && TZ_COORDS[tz]) return { ...TZ_COORDS[tz] };
  const lon = roundCoord(15 * (utcOffsetMinutes / 60));
  const clamped = Math.max(-180, Math.min(180, lon));
  return { lat: DEFAULT_LAT, lon: clamped };
}

export function currentTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

export function parseGeoCache(raw: unknown): GeoCache | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  if (typeof d.lat !== 'number' || typeof d.lon !== 'number') return null;
  if (!Number.isFinite(d.lat) || !Number.isFinite(d.lon)) return null;
  if (Math.abs(d.lat) > 90 || Math.abs(d.lon) > 180) return null;
  return {
    lat: roundCoord(d.lat),
    lon: roundCoord(d.lon),
    source: d.source === 'gps' ? 'gps' : 'timezone',
    asked: d.asked === true,
  };
}

/** Cached GPS if we have it, otherwise the time-zone approximation. Does not ask the browser. */
export function effectiveLocation(
  cache: GeoCache | null,
  tz: string | undefined,
  utcOffsetMinutes: number,
): { coords: Coords; source: GeoSource; asked: boolean } {
  if (cache && cache.source === 'gps') return { coords: { lat: cache.lat, lon: cache.lon }, source: 'gps', asked: cache.asked };
  const coords = locationFromTimeZone(tz, utcOffsetMinutes);
  return { coords, source: 'timezone', asked: cache?.asked === true };
}
