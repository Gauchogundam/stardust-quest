import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { createInitialState, resetAll, rollover, type GameState } from '../core';
import type { StorageAdapter } from '../storage';
import { getSkin, type Skin } from '../skins';

type Update = (s: GameState) => GameState;

interface Ctx {
  state: GameState;
  /** run a pure core function on the state */
  apply: (fn: Update) => void;
  skin: Skin;
  resetData: () => void;
  forceNewDay: () => void;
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

  // Apply the skin's theme variables to the page.
  useEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(skin.theme)) root.style.setProperty(k, v);
    document.title = skin.labels.appName;
  }, [skin]);

  const apply = useCallback((fn: Update) => dispatch(fn), []);
  const resetData = useCallback(() => {
    dispatch((s) => resetAll(todayDate(), { skinId: s.settings.skinId }));
  }, []);
  const forceNewDay = useCallback(() => dispatch((s) => rollover(s, todayDate(), true)), []);

  const value = useMemo(
    () => (state ? { state, apply, skin, resetData, forceNewDay } : null),
    [state, apply, skin, resetData, forceNewDay],
  );
  if (!ready || !value) return <div className="loading">✨</div>;
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}
