import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { GEO_EVENT, createInitialState, rewindStory, msUntilNextSunEvent, resetAll, resolveThemeMode, rollover, sunTimesForDate, type Coords, type GameState, type GeoSource, type SunWindow, type ThemeMode } from '../core';
import { currentLocation } from './geo';
import type { StorageAdapter } from '../storage';
import { getSkin, type Skin } from '../skins';

type Update = (s: GameState) => GameState;

interface Ctx {
  state: GameState;
  /** run a pure core function on the state */
  apply: (fn: Update) => void;
  skin: Skin;
  /** current look (day or night), from the clock or the tester override */
  mode: ThemeMode;
  /** Today's sunrise and sunset, or null when Auto falls back to 6:00–18:00 */
  sun: SunWindow | null;
  geo: { coords: Coords; source: GeoSource; asked: boolean };
  resetData: () => void;
  forceNewDay: () => void;
  rewindStoryTester: () => void;
}

const GameContext = createContext<Ctx | null>(null);

export function todayDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function useGame(): Ctx {
  const c = useContext(GameContext);
  if (!c) throw new Error('useGame outside provider');
  return c;
}
export const useSkin = () => useGame().skin;

export function GameProvider({ storage, children }: { storage: StorageAdapter; children: ReactNode }) {
  const [state, dispatch] = useReducer((s: GameState | null, fn: Update | { init: GameState }) => {
    if (typeof fn !== 'function') return fn.init;
    return s ? fn(s) : s;
  }, null as GameState | null);
  const [ready, setReady] = useState(false);
  const storageRef = useRef(storage);

  useEffect(() => {
    let alive = true;
    storageRef.current.load().then((loaded) => {
      if (!alive) return;
      const today = todayDate();
      dispatch({ init: rollover(loaded ?? createInitialState(today), today) });
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Save every change.
  useEffect(() => {
    if (state) void storageRef.current.save(state);
  }, [state]);

  // New calendar day while the app is open / comes back to the foreground.
  useEffect(() => {
    const check = () => dispatch((s) => rollover(s, todayDate()));
    const id = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  const skin = getSkin(state?.settings.skinId ?? 'magic');

  // Local time, re-checked every minute, at the next sunrise/sunset, and when the app comes back.
  const [now, setNow] = useState(() => new Date());
  const [loc, setLoc] = useState(() => currentLocation());
  useEffect(() => {
    let interval = 0;
    let sunTimer = 0;
    const tick = () => {
      const at = new Date();
      setNow(at);
      setLoc(currentLocation(at));
    };
    const armSun = () => {
      window.clearTimeout(sunTimer);
      const at = new Date();
      const place = currentLocation(at);
      const sun = sunTimesForDate(at, place.coords.lat, place.coords.lon);
      if (!sun) return;
      sunTimer = window.setTimeout(() => { tick(); armSun(); }, msUntilNextSunEvent(at, sun));
    };
    const wake = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      tick();
      armSun();
    };
    const toNextMinute = 60_000 - (Date.now() % 60_000) + 50;
    const timeout = window.setTimeout(() => {
      wake();
      interval = window.setInterval(wake, 60_000);
    }, toNextMinute);
    armSun();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    window.addEventListener('pageshow', wake);
    window.addEventListener(GEO_EVENT, wake);
    return () => {
      window.clearTimeout(timeout);
      window.clearTimeout(sunTimer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', wake);
      window.removeEventListener('pageshow', wake);
      window.removeEventListener(GEO_EVENT, wake);
    };
  }, []);
  const sun = sunTimesForDate(now, loc.coords.lat, loc.coords.lon);
  const mode = resolveThemeMode(
    { hour: now.getHours(), minute: now.getMinutes() },
    state?.settings.themeOverride ?? 'auto',
    sun,
  );

  // Apply the skin's variables for the current look to the page.
  useEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(skin.themes[mode])) root.style.setProperty(k, v);
    root.dataset.theme = mode;
    document.title = skin.labels.appName;
  }, [skin, mode]);

  const apply = useCallback((fn: Update) => dispatch(fn), []);
  const resetData = useCallback(() => {
    dispatch((s) => resetAll(todayDate(), { skinId: s.settings.skinId }));
  }, []);
  // Tester "new day": a fresh checklist only. The story line and its unlock dates are never touched here.
  const forceNewDay = useCallback(() => dispatch((s) => rollover(s, todayDate(), true)), []);
  const rewindStoryTester = useCallback(() => dispatch((s) => rewindStory(s)), []);

  const value = useMemo(
    () => (state ? { state, apply, skin, mode, sun, geo: loc, resetData, forceNewDay, rewindStoryTester } : null),
    [state, apply, skin, mode, sun, loc, resetData, forceNewDay, rewindStoryTester],
  );
  if (!ready || !value) return <div className="loading">✨</div>;
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}
