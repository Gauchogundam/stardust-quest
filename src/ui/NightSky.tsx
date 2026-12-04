import { useEffect, useRef } from 'react';
import { FALLING_STAR, NIGHT_STARS, STAR_MEMORY_LINE } from '../core';
import { playNightTone } from './feedback';
import { useGame } from './store';

/** Calm night ritual after confirming End my day. CSS/SVG only (no AI art). */
export function NightSky({ onContinue, onBack }: { onContinue: () => void; onBack: () => void }) {
  const { state: s, skin } = useGame();
  const L = skin.labels;
  const played = useRef(false);

  useEffect(() => {
    if (played.current) return;
    played.current = true;
    playNightTone(s.settings.feedbackMuted);
  }, [s.settings.feedbackMuted]);

  return (
    <div className="sheet eod night-sky" role="dialog" aria-label={STAR_MEMORY_LINE} onClick={onContinue}>
      <div className="sheet-head night-sky-head">
        <button
          className="back"
          onClick={(e) => { e.stopPropagation(); onBack(); }}
          aria-label={L.close}
        >
          ‹ {L.close}
        </button>
      </div>
      <svg className="night-sky-art" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <radialGradient id="night-moon-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f7e7b0" stopOpacity="0.9" />
            <stop offset="55%" stopColor="#e9b949" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#e9b949" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle className="night-moon-glow" cx="78" cy="16" r="10" fill="url(#night-moon-glow)" />
        <circle className="night-moon" cx="78" cy="16" r="4.2" fill="#f7e7b0" />
        {NIGHT_STARS.map((st, i) => (
          <circle
            key={i}
            className={`night-sky-star${st.drift ? ' drift' : ''}`}
            cx={st.x}
            cy={st.y}
            r={st.r * 0.28}
            style={{ ['--d' as string]: `${st.delay}s`, ['--t' as string]: `${st.duration}s` }}
          />
        ))}
      </svg>
      <div
        className="night-sky-fall"
        aria-hidden
        style={{
          ['--fall-x1' as string]: `${FALLING_STAR.x1}%`,
          ['--fall-y1' as string]: `${FALLING_STAR.y1}%`,
          ['--fall-x2' as string]: `${FALLING_STAR.x2}%`,
          ['--fall-y2' as string]: `${FALLING_STAR.y2}%`,
        }}
      >
        <span className="night-sky-streak" />
      </div>
      <div className="night-sky-copy" onClick={(e) => e.stopPropagation()}>
        <p className="night-sky-line">{STAR_MEMORY_LINE}</p>
        <button className="btn primary big" onClick={onContinue}>{L.eodNightContinue}</button>
      </div>
    </div>
  );
}
