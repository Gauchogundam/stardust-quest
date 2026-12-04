// Browser location for Auto sunset. Cached, asked at most once. Never called on first app load.
import { GEO_EVENT, GEO_KEY, currentTimeZone, effectiveLocation, parseGeoCache, roundCoord, type Coords, type GeoCache, type GeoSource } from '../core';

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadGeoCache(): GeoCache | null {
  try {
    const raw = storage()?.getItem(GEO_KEY);
    return raw ? parseGeoCache(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveGeoCache(cache: GeoCache): void {
  try {
    storage()?.setItem(GEO_KEY, JSON.stringify(cache));
  } catch { /* ignore */ }
  try {
    window.dispatchEvent(new Event(GEO_EVENT));
  } catch { /* no window in tests */ }
}

/** Location to use right now, without prompting: cached GPS, or a time-zone approximation. */
export function currentLocation(now: Date = new Date()): { coords: Coords; source: GeoSource; asked: boolean } {
  return effectiveLocation(loadGeoCache(), currentTimeZone(), -now.getTimezoneOffset());
}

export type GeoAskResult = 'granted' | 'denied' | 'unavailable';

/**
 * Ask the browser for a location once. On success, caches lat/lon rounded to one decimal.
 * On denial or failure, marks asked so we do not prompt again, and Auto keeps the time-zone fallback.
 */
let inFlight: Promise<GeoAskResult> | null = null;

export function requestBrowserLocation(): Promise<GeoAskResult> {
  if (inFlight) return inFlight;
  const existing = loadGeoCache();
  if (existing?.source === 'gps') return Promise.resolve('granted');
  if (existing?.asked) return Promise.resolve('denied');

  const fallback = (result: GeoAskResult): GeoAskResult => {
    const approx = currentLocation();
    saveGeoCache({ lat: approx.coords.lat, lon: approx.coords.lon, source: 'timezone', asked: true });
    return result;
  };

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    fallback('unavailable');
    return Promise.resolve('unavailable');
  }

  const pending: Promise<GeoAskResult> = new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        saveGeoCache({
          lat: roundCoord(pos.coords.latitude),
          lon: roundCoord(pos.coords.longitude),
          source: 'gps',
          asked: true,
        });
        resolve('granted');
      },
      (err) => {
        resolve(fallback(err.code === 1 ? 'denied' : 'unavailable'));
      },
      { enableHighAccuracy: false, maximumAge: 86_400_000, timeout: 10_000 },
    );
  });
  inFlight = pending;
  void pending.finally(() => { inFlight = null; });
  return pending;
}
