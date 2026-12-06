// Juicy feedback: a chime made live with Web Audio (no recordings, no AI audio), a short buzz
// (navigator.vibrate; quietly does nothing where unsupported, e.g. iOS), sparkles and a bar burst.
import { useEffect, useRef, useState } from 'react';
import { FEEDBACK, MORNING_TONE, NIGHT_TONE, feedbackBetween, type FeedbackKind, type GameState } from '../core';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** iOS/Safari only allow sound after a tap: wake the audio context on the first touch. */
export function unlockAudioOnFirstTap() {
  const wake = () => {
    audio();
    window.removeEventListener('pointerdown', wake);
    window.removeEventListener('keydown', wake);
  };
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);
}

export function playChime(kind: FeedbackKind) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + 0.02;
  const master = ac.createGain();
  master.gain.value = 0.18;
  master.connect(ac.destination);
  for (const n of FEEDBACK[kind].notes) {
    // A bell: a sine plus a quieter overtone, each fading out quickly.
    for (const [mult, vol] of [[1, 1], [2.76, 0.25]] as const) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.value = n.f * mult;
      g.gain.setValueAtTime(0.0001, t0 + n.at);
      g.gain.exponentialRampToValueAtTime(vol, t0 + n.at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.len);
      osc.connect(g).connect(master);
      osc.start(t0 + n.at);
      osc.stop(t0 + n.at + n.len + 0.05);
    }
  }
}

/** Very soft bedtime tone after End my day. No sparkles, no buzz. Mute silences it. */
export function playNightTone(muted: boolean) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + 0.04;
  const master = ac.createGain();
  master.gain.value = NIGHT_TONE.gain;
  master.connect(ac.destination);
  for (const n of NIGHT_TONE.notes) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = n.f;
    g.gain.setValueAtTime(0.0001, t0 + n.at);
    g.gain.exponentialRampToValueAtTime(0.7, t0 + n.at + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.len);
    osc.connect(g).connect(master);
    osc.start(t0 + n.at);
    osc.stop(t0 + n.at + n.len + 0.05);
  }
}

/** Soft rising morning chime for the sunrise scene. Mute silences it; no buzz, no sparkles. */
export function playMorningTone(muted: boolean) {
  if (muted) return;
  const ac = audio();
  if (!ac || ac.state !== 'running') return; // before any tap the browser keeps audio asleep; stay silent rather than queue it
  const t0 = ac.currentTime + 0.04;
  const master = ac.createGain();
  master.gain.value = MORNING_TONE.gain;
  master.connect(ac.destination);
  for (const n of MORNING_TONE.notes) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = n.f;
    g.gain.setValueAtTime(0.0001, t0 + n.at);
    g.gain.exponentialRampToValueAtTime(0.6, t0 + n.at + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.len);
    osc.connect(g).connect(master);
    osc.start(t0 + n.at);
    osc.stop(t0 + n.at + n.len + 0.05);
  }
}

export function buzz(pattern: number[]) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
  } catch {
    /* not supported (iOS): no-op */
  }
}

export const reducedMotion = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SPARKLE_EVENT = 'sq-sparkle';

/** Fire one feedback moment. Mute silences sound and buzz; sparkles and the bar burst stay (and follow reduced motion). */
export function celebrate(kind: FeedbackKind, muted: boolean) {
  if (!muted) {
    playChime(kind);
    buzz(FEEDBACK[kind].vibrate);
  }
  window.dispatchEvent(new CustomEvent(SPARKLE_EVENT, { detail: kind }));
  if (kind === 'step') {
    const root = document.documentElement;
    root.dataset.burst = 'on';
    window.setTimeout(() => { delete root.dataset.burst; }, 900);
  }
}

/** Watches the game state and celebrates whatever just finished or opened. */
export function useFeedback(state: GameState) {
  const prev = useRef(state);
  useEffect(() => {
    const before = prev.current;
    prev.current = state;
    if (before === state) return;
    for (const kind of feedbackBetween(before, state)) celebrate(kind, state.settings.feedbackMuted);
  }, [state]);
}

interface Burst { id: number; kind: FeedbackKind; bits: { x: number; y: number; d: number; s: number; c: number }[] }

/** Sparkles over everything for about a second. Not shown at all with prefers-reduced-motion. */
export function Sparkles() {
  const [bursts, setBursts] = useState<Burst[]>([]);
  useEffect(() => {
    let n = 0;
    const on = (e: Event) => {
      if (reducedMotion()) return;
      const kind = (e as CustomEvent<FeedbackKind>).detail;
      const count = kind === 'chest' ? 28 : kind === 'letter' ? 16 : 18;
      const id = ++n;
      const bits = Array.from({ length: count }, () => ({
        x: 10 + Math.random() * 80,
        y: 20 + Math.random() * 55,
        d: Math.random() * 0.35,
        s: 0.6 + Math.random() * 0.9,
        c: Math.floor(Math.random() * 3),
      }));
      setBursts((b) => [...b, { id, kind, bits }]);
      window.setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1500);
    };
    window.addEventListener(SPARKLE_EVENT, on);
    return () => window.removeEventListener(SPARKLE_EVENT, on);
  }, []);
  if (!bursts.length) return null;
  return (
    <div className="sparkles" aria-hidden>
      {bursts.flatMap((b) =>
        b.bits.map((p, i) => (
          <span
            key={`${b.id}-${i}`}
            className={`sparkle c${p.c}`}
            style={{ left: `${p.x}%`, top: `${p.y}%`, animationDelay: `${p.d}s`, transform: `scale(${p.s})` }}
          >✦</span>
        )),
      )}
    </div>
  );
}
