// In-app screens are real browser history entries, so Android/browser Back goes back one screen
// (a sheet, popup, tab, or onboarding step). Today with nothing open is the root; Back may leave the app.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { StepId } from '../core';
import { loadPrefs } from '../notify/prefs';

export type Tab = 'today' | 'toolbox' | 'jar' | 'story' | 'me';
export type PopupId = 'energy' | 'wand' | 'story';

export interface NavState {
  tab: Tab;
  step: StepId | null;
  toolId: string | null;
  eod: boolean;
  pickMode: boolean;
  /** 0–3 while setup is on screen; null when setup is not showing */
  onboardStep: number | null;
  popup: PopupId | null;
  /** Mirror persona walkthrough step 0–4 while it is on screen; null otherwise */
  persona: number | null;
  /** short Spell of the Day swap list is open */
  spellSwap: boolean;
  /** morning character visit scene is open */
  visit: boolean;
  /** calm night ritual after confirming End my day, before the letter/chest flow */
  eodNight: boolean;
}

export const rootNav = (): NavState => ({
  tab: 'today',
  step: null,
  toolId: null,
  eod: false,
  pickMode: false,
  onboardStep: loadPrefs().onboarded ? null : 0,
  popup: null,
  persona: null,
  spellSwap: false,
  visit: false,
  eodNight: false,
});

const same = (a: NavState, b: NavState) =>
  a.tab === b.tab && a.step === b.step && a.toolId === b.toolId && a.eod === b.eod && a.pickMode === b.pickMode && a.onboardStep === b.onboardStep && a.popup === b.popup && a.persona === b.persona && a.spellSwap === b.spellSwap && a.visit === b.visit && a.eodNight === b.eodNight;

function isNav(x: unknown): x is NavState {
  return !!x && typeof x === 'object' && 'tab' in x && 'onboardStep' in x;
}

interface Ctx {
  nav: NavState;
  /** Open a screen (or move to the next onboarding step) and add a history entry. */
  push: (patch: Partial<NavState>) => void;
  /** Change the current entry without adding one (first load, finishing setup). */
  replace: (patch: Partial<NavState>) => void;
  /** In-app Back: same as the phone's Back, one history entry. */
  goBack: () => void;
  /** Close setup and drop its history entries so Back from Today does not reopen it. */
  finishOnboard: () => void;
  /** Close the persona walkthrough and drop its history entries (so Back from Today does not reopen it). */
  finishPersona: () => void;
}

const NavContext = createContext<Ctx | null>(null);
export const useNav = () => {
  const c = useContext(NavContext);
  if (!c) throw new Error('useNav outside provider');
  return c;
};

export function NavProvider({ children }: { children: ReactNode }) {
  const [nav, setNav] = useState<NavState>(() => rootNav());
  const navRef = useRef(nav);
  navRef.current = nav;
  const pushedOnboard = useRef(nav.onboardStep === 0 ? 0 : 0); // first-run uses replace for step 0
  const pending = useRef<NavState | null>(null);

  const write = (next: NavState, mode: 'push' | 'replace') => {
    if (same(navRef.current, next) && mode !== 'replace') return;
    // Count onboarding pushes so we can drop them when setup finishes.
    if (mode === 'push' && next.onboardStep !== null && (navRef.current.onboardStep === null || next.onboardStep !== navRef.current.onboardStep)) {
      pushedOnboard.current += 1;
    }
    navRef.current = next;
    setNav(next);
    const fn = mode === 'push' ? history.pushState : history.replaceState;
    fn.call(history, next, '');
  };

  useEffect(() => {
    history.replaceState(navRef.current, '');
    const onPop = (e: PopStateEvent) => {
      const dest = pending.current;
      if (dest) {
        pending.current = null;
        pushedOnboard.current = 0;
        navRef.current = dest;
        setNav(dest);
        history.replaceState(dest, '');
        return;
      }
      const s = isNav(e.state) ? { ...rootNav(), ...e.state, persona: (e.state as Partial<NavState>).persona ?? null, spellSwap: !!(e.state as Partial<NavState>).spellSwap, visit: !!(e.state as Partial<NavState>).visit, eodNight: !!(e.state as Partial<NavState>).eodNight } : rootNav();
      navRef.current = s;
      setNav(s);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const push = useCallback((patch: Partial<NavState>) => write({ ...navRef.current, ...patch }, 'push'), []);
  const replace = useCallback((patch: Partial<NavState>) => write({ ...navRef.current, ...patch }, 'replace'), []);
  const goBack = useCallback(() => history.back(), []);
  const finishOnboard = useCallback(() => {
    const dest: NavState = { ...navRef.current, onboardStep: null, popup: null };
    const n = pushedOnboard.current;
    if (n > 0 && history.length > 1) {
      pending.current = dest;
      history.go(-n);
    } else {
      pushedOnboard.current = 0;
      navRef.current = dest;
      setNav(dest);
      history.replaceState(dest, '');
    }
  }, []);

  const finishPersona = useCallback(() => {
    const dest: NavState = { ...navRef.current, persona: null };
    // Step k is history entry k + 1 of the walkthrough, so going back k + 1 lands where it was opened.
    const n = (navRef.current.persona ?? -1) + 1;
    if (n > 0 && history.length > n) {
      pending.current = dest;
      history.go(-n);
    } else {
      navRef.current = dest;
      setNav(dest);
      history.replaceState(dest, '');
    }
  }, []);

  return <NavContext.Provider value={{ nav, push, replace, goBack, finishOnboard, finishPersona }}>{children}</NavContext.Provider>;
}
