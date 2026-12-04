import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GEO_KEY } from '../core';
import { loadGeoCache, requestBrowserLocation } from './geo';

const mem = new Map<string, string>();

beforeEach(() => {
  mem.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  } as Storage;
  vi.unstubAllGlobals();
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete (globalThis as { localStorage?: Storage }).localStorage;
});

describe('browser location for sunset', () => {
  it('caches rounded GPS coordinates when the user allows it', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (ok: (p: { coords: { latitude: number; longitude: number } }) => void) => {
          ok({ coords: { latitude: 50.45, longitude: -104.62 } });
        },
      },
    });
    await expect(requestBrowserLocation()).resolves.toBe('granted');
    expect(loadGeoCache()).toEqual({ lat: 50.5, lon: -104.6, source: 'gps', asked: true });
  });

  it('on denial, marks asked and keeps a time-zone approximation so Auto still works', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (_ok: unknown, err: (e: { code: number }) => void) => {
          err({ code: 1 });
        },
      },
    });
    await expect(requestBrowserLocation()).resolves.toBe('denied');
    const cache = loadGeoCache();
    expect(cache?.asked).toBe(true);
    expect(cache?.source).toBe('timezone');
    expect(cache?.lat).toBeTruthy();
    // A second call must not prompt again.
    const prompt = vi.fn();
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: prompt } });
    await expect(requestBrowserLocation()).resolves.toBe('denied');
    expect(prompt).not.toHaveBeenCalled();
    expect(mem.get(GEO_KEY)).toBeTruthy();
  });
});
