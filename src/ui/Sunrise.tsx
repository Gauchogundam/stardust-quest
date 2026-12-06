import { useCallback, useEffect, useRef, useState } from 'react';
import { NIGHT_STARS, SUNRISE_FADE_MS, SUNRISE_MS, SUNRISE_REDUCED_MS, afterSunrise, markSunrise, sunriseDue, visitOpen } from '../core';
import { loadPrefs } from '../notify/prefs';
import { labelIsSample } from '../skins/magic/labels';
import { SampleTag } from './common';
import { playMorningTone } from './feedback';
import { useNav } from './nav';
import { todayDate, useGame } from './store';

/** Tester button on Me fires this to watch the scene again (no state change). */
export const REPLAY_SUNRISE_EVENT = 'stardust-quest-replay-sunrise';

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Morning counterpart to the End my day night sky. Plays once per local date, the first time the app is open that day:
 * the night fades, stars drift away, the sun comes up and warm light fills the screen. Tap anywhere to skip.
 * Then it hands over to the morning character visit (when the character is at the door) or just Today.
 */
export function SunriseScene() {
  const { state: s, apply, skin } = useGame();
  const L = skin.labels;
  const { push } = useNav();
  const [playing, setPlaying] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [replay, setReplay] = useState(false);
  const replayRef = useRef(false);
  const timers = useRef<number[]>([]);
  const stateRef = useRef(s);
  stateRef.current = s;
  const dayKey = s.day.dayKey;

  const clear = () => { timers.current.forEach((id) => window.clearTimeout(id)); timers.current = []; };

  const finish = useCallback(() => {
    clear();
    setPlaying(false);
    setLeaving(false);
    const wasReplay = replayRef.current;
    replayRef.current = false;
    setReplay(false);
    if (wasReplay) return;
    const prefs = loadPrefs();
    const now = new Date();
    const open = visitOpen({ hour: now.getHours(), minute: now.getMinutes() }, prefs.dayStart);
    if (afterSunrise(stateRef.current, open) === 'visit') push({ visit: true });
  }, [push]);

  const finishRef = useRef(finish);
  finishRef.current = finish;

  const start = useCallback((isReplay: boolean) => {
    clear();
    replayRef.current = isReplay;
    setReplay(isReplay);
    setLeaving(false);
    setPlaying(true);
    playMorningTone(stateRef.current.settings.feedbackMuted);
    const total = reducedMotion() ? SUNRISE_REDUCED_MS : SUNRISE_MS;
    timers.current.push(window.setTimeout(() => setLeaving(true), total - SUNRISE_FADE_MS));
    timers.current.push(window.setTimeout(() => finishRef.current(), total));
  }, []);

  // First open on a new local date (also when the date turns over while the app is open). Marked at once, so a reload never replays it.
  useEffect(() => {
    const today = todayDate();
    if (!sunriseDue(stateRef.current, today)) return;
    apply((x) => markSunrise(x, today));
    if (!loadPrefs().onboarded) return; // first setup comes first; the sunrise starts from tomorrow
    start(false);
  }, [dayKey, apply, start]);

  useEffect(() => {
    const onReplay = () => start(true);
    window.addEventListener(REPLAY_SUNRISE_EVENT, onReplay);
    return () => window.removeEventListener(REPLAY_SUNRISE_EVENT, onReplay);
  }, [start]);


  useEffect(() => () => clear(), []);

  if (!playing) return null;
  const skip = () => {
    if (leaving) return;
    clear();
    setLeaving(true);
    timers.current.push(window.setTimeout(() => finishRef.current(), SUNRISE_FADE_MS));
  };
  const line = L.morningLine;
  return (
    <div
      className={`sunrise ${leaving ? 'leaving' : ''}`}
      role="dialog"
      aria-label={line}
      data-replay={replay ? 'yes' : undefined}
      onClick={skip}
      onKeyDown={(e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') skip(); }}
    >
      <div className="sr-layer sr-dawn" aria-hidden />
      <div className="sr-layer sr-night" aria-hidden />
      <div className="sr-layer sr-day" aria-hidden />
      <svg className="sr-stars" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden>
        {NIGHT_STARS.map((st, i) => (
          <circle key={i} className="sr-star" cx={st.x} cy={st.y} r={st.r * 0.28} style={{ ['--d' as string]: `${(0.15 + (i % 6) * 0.21).toFixed(2)}s` }} />
        ))}
      </svg>
      <div className="sr-sun-wrap" aria-hidden>
        <div className="sr-glow" />
        <div className="sr-sun" />
      </div>
      <div className="sr-layer sr-warm" aria-hidden />
      <svg className="sr-hills" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden>
        <path className="sr-hill back" d="M0 14 C 18 6, 32 8, 48 13 S 78 5, 100 11 L 100 30 L 0 30 Z" />
        <path className="sr-hill front" d="M0 21 C 20 14, 38 24, 58 19 S 86 13, 100 20 L 100 30 L 0 30 Z" />
      </svg>
      <button type="button" className="sr-skip" onClick={(e) => { e.stopPropagation(); skip(); }}>{L.morningSkip}</button>
      <div className="sr-copy">
        <p className="sr-line">{line}</p>
        {labelIsSample('morningLine') && <SampleTag />}
      </div>
    </div>
  );
}
