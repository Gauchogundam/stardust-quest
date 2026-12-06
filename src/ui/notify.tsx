import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { todaysCards } from '../notify/cards';
import { DEFAULT_DAY_END, DEFAULT_DAY_START, hourLabel, loadPrefs, savePrefs, type NotifyPrefs } from '../notify/prefs';
import { enablePush, isInstalled, permission, registerWorker, syncAll } from '../notify/sync';
import { starJarMoved, starJarReminderLabel } from '../notify/starJar';
import { useGame, todayDate } from './store';
import { useNav } from './nav';

interface Ctx {
  prefs: NotifyPrefs;
  perm: NotificationPermission | 'unsupported';
  installed: boolean;
  bellOn: (cardId: string) => boolean;
  toggleBell: (cardId: string) => void;
  setPrefs: (p: Partial<NotifyPrefs>) => void;
  turnOn: () => Promise<void>;
  bannerDismissed: boolean;
  dismissBanner: () => void;
}
const NotifyContext = createContext<Ctx | null>(null);
export const useNotify = () => {
  const c = useContext(NotifyContext);
  if (!c) throw new Error('useNotify outside provider');
  return c;
};
export { hourLabel };

const BANNER_KEY = 'stardust-quest-notify-banner';

export function NotifyProvider({ children }: { children: ReactNode }) {
  const { state, skin } = useGame();
  const [prefs, setPrefsState] = useState(loadPrefs);
  const [perm, setPerm] = useState(permission);
  const [bannerDismissed, setBanner] = useState(() => localStorage.getItem(BANNER_KEY) === '1');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Register the worker; if permission was already granted (e.g. earlier visit) make sure this device is subscribed.
  useEffect(() => { void registerWorker().then(() => (permission() === 'granted' ? enablePush().then(() => setPerm(permission())) : undefined)).catch(() => undefined); }, []);
  useEffect(() => savePrefs(prefs), [prefs]);

  const cards = useMemo(() => todaysCards(state, skin), [state, skin]);
  const cardsKey = JSON.stringify(cards);
  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void syncAll(prefs, cards, state.day.dayKey.slice(0, 10) || todayDate()), 800);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs, cardsKey, perm]);

  const setPrefs = useCallback((p: Partial<NotifyPrefs>) => setPrefsState((x) => ({ ...x, ...p })), []);
  const toggleBell = useCallback((id: string) => setPrefsState((x) => ({ ...x, bellsOff: x.bellsOff.includes(id) ? x.bellsOff.filter((b) => b !== id) : [...x.bellsOff, id] })), []);
  const turnOn = useCallback(async () => {
    const p = await enablePush().catch(() => 'denied' as const);
    setPerm(p);
    if (p === 'granted') setPrefsState((x) => ({ ...x, enabled: true }));
  }, []);
  const dismissBanner = useCallback(() => { localStorage.setItem(BANNER_KEY, '1'); setBanner(true); }, []);

  const value = useMemo(
    () => ({ prefs, perm, installed: isInstalled(), bellOn: (id: string) => !prefs.bellsOff.includes(id), toggleBell, setPrefs, turnOn, bannerDismissed, dismissBanner }),
    [prefs, perm, toggleBell, setPrefs, turnOn, bannerDismissed, dismissBanner],
  );
  return <NotifyContext.Provider value={value}>{children}</NotifyContext.Provider>;
}

export function Bell({ cardId, name }: { cardId: string; name: string }) {
  const { bellOn, toggleBell } = useNotify();
  const on = bellOn(cardId);
  return (
    <button type="button" className={`bell ${on ? 'on' : 'off'}`} aria-pressed={on} aria-label={`Reminder for ${name}: ${on ? 'on' : 'off'}`} onClick={(e) => { e.stopPropagation(); toggleBell(cardId); }}>
      {on ? '🔔' : '🔕'}
    </button>
  );
}

export function ReminderBanner() {
  const { perm, bannerDismissed, dismissBanner, turnOn } = useNotify();
  if (perm !== 'default' || bannerDismissed) return null;
  return (
    <div className="card banner">
      <p><strong>🔔 Turn on reminders?</strong> One gentle nudge an hour for your current card.</p>
      <div className="banner-actions">
        <button className="btn small primary" onClick={() => void turnOn()}>Turn on reminders</button>
        <button className="btn small" onClick={dismissBanner}>Not now</button>
      </div>
    </div>
  );
}

/** "My day": start and end times. Start = morning message + first hourly reminder; end = no reminders after. */
export function MyDay() {
  const { skin } = useGame();
  const L = skin.labels;
  const { prefs, setPrefs } = useNotify();
  const { push } = useNav();
  const set = !!prefs.dayStart;
  return (
    <section className="card">
      <h2>🌅 {L.yourDayTitle}</h2>
      <p className="muted small">{L.yourDayHelp}</p>
      {!set && <p className="muted small">{L.dayNotSet}</p>}
      {!set && <button className="btn" onClick={() => setPrefs({ dayStart: DEFAULT_DAY_START, dayEnd: prefs.dayEnd ?? DEFAULT_DAY_END, onboarded: true })}>{L.daySetButton}</button>}
      {set && (
        <>
          <div className="day-row">
            <label>
              {L.dayStartLabel}
              <input className="time-input" type="time" value={prefs.dayStart ?? DEFAULT_DAY_START} onChange={(e) => e.target.value && setPrefs({ dayStart: e.target.value })} />
            </label>
            <label>
              {L.dayEndLabel}
              <input className="time-input" type="time" value={prefs.dayEnd ?? DEFAULT_DAY_END} onChange={(e) => e.target.value && setPrefs({ dayEnd: e.target.value })} />
            </label>
          </div>
          <button className="link small" onClick={() => setPrefs({ dayStart: null, dayEnd: null })}>{L.dayClearButton}</button>
        </>
      )}
      <button className="btn" onClick={() => { setPrefs({ onboarded: false }); push({ onboardStep: 0 }); }}>{L.redoSetup}</button>
      <p className="muted small">{L.redoSetupHelp}</p>
    </section>
  );
}

export function ReminderSettings() {
  const { prefs, perm, installed, setPrefs, turnOn } = useNotify();
  const hours = Array.from({ length: 24 }, (_, h) => h);
  return (
    <section className="card">
      <h2>🔔 Reminders</h2>
      <p className="muted small">One reminder an hour for your current card (the first one not done yet with its bell on). Tap the bell on a card to switch it off or on.</p>
      <p className="small star-jar-time" data-tester="star-jar-reminder">
        <strong>Star Jar reminder: {starJarReminderLabel(prefs)}</strong>
        <em className="muted"> {starJarMoved(prefs) && !prefs.bellsOff.includes('starjar') ? 'Your evening ends early, so it comes 30 minutes before your day end (or quiet hours). ' : ''}Once in the evening, your phone's time, and only if the Star Jar isn't done yet.</em>
      </p>
      {perm === 'unsupported' && <p className="muted small">This browser can't show reminders. Try Chrome on your phone.</p>}
      {perm === 'denied' && <p className="muted small">Notifications are blocked. In Chrome, tap the lock icon by the address, then Permissions, then allow Notifications.</p>}
      {perm === 'default' && <button className="btn primary" onClick={() => void turnOn()}>Turn on reminders</button>}
      {perm === 'granted' && (
        <label className="setting">
          <input type="checkbox" checked={prefs.enabled} onChange={(e) => setPrefs({ enabled: e.target.checked })} />
          <span><strong>Reminders on</strong><em>Master switch for all cards.</em></span>
        </label>
      )}
      {!(prefs.dayStart && prefs.dayEnd) && <div className="setting-block">
        <strong>Quiet hours</strong>
        <em>No reminders between these times (your phone's time zone).</em>
        <div className="quiet-row">
          <select className="select" aria-label="Quiet hours start" value={prefs.quietStart} onChange={(e) => setPrefs({ quietStart: Number(e.target.value) })}>
            {hours.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
          </select>
          <span>to</span>
          <select className="select" aria-label="Quiet hours end" value={prefs.quietEnd} onChange={(e) => setPrefs({ quietEnd: Number(e.target.value) })}>
            {hours.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
          </select>
        </div>
      </div>}
      {!installed && <p className="muted small">Tip: for the most reliable reminders, add this app to your Home Screen (Chrome menu ⋮, then Add to Home screen).</p>}
    </section>
  );
}
