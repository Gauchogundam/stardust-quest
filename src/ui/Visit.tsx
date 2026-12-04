import { useEffect, useState } from 'react';
import {
  CHARACTERS, SIDE_QUEST_JOULES, linesUnlocked, markVisitSeen, setSideQuest, stepsToNextLine, storyRanOut, todayScene, visitOpen,
  fillTool, type StoryCharacter,
} from '../core';
import { loadPrefs, PREFS_EVENT } from '../notify/prefs';
import { Backdrop, SampleTag } from './common';
import { useGame } from './store';
import { useNav } from './nav';

/** Placeholder picture: a plain silhouette built from simple shapes (not AI art). */
export function Silhouette({ c, size = 72 }: { c: StoryCharacter; size?: number }) {
  const fill = c.color;
  return (
    <svg className="silhouette" width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <circle cx="50" cy="50" r="48" className="silhouette-bg" />
      {c.shape === 'wings' ? (
        <g fill={fill}>
          <ellipse cx="32" cy="42" rx="20" ry="16" transform="rotate(-25 32 42)" />
          <ellipse cx="68" cy="42" rx="20" ry="16" transform="rotate(25 68 42)" />
          <ellipse cx="36" cy="66" rx="13" ry="10" transform="rotate(20 36 66)" />
          <ellipse cx="64" cy="66" rx="13" ry="10" transform="rotate(-20 64 66)" />
          <ellipse cx="50" cy="54" rx="5" ry="22" />
          <path d="M48 32 Q42 18 36 16 M52 32 Q58 18 64 16" stroke={fill} strokeWidth="2.5" fill="none" />
        </g>
      ) : (
        <g fill={fill}>
          <circle cx="50" cy="40" r="16" />
          <path d="M18 92 Q20 62 50 60 Q80 62 82 92 Z" />
          {c.shape === 'hat' && <><rect x="30" y="24" width="40" height="5" rx="2" /><rect x="37" y="10" width="26" height="16" rx="3" /></>}
          {c.shape === 'bun' && <circle cx="50" cy="20" r="9" />}
          {c.shape === 'round' && <><circle cx="34" cy="34" r="9" /><circle cx="66" cy="34" r="9" /><circle cx="50" cy="26" r="11" /></>}
        </g>
      )}
    </svg>
  );
}

function useClockAndStart() {
  const [now, setNow] = useState(() => new Date());
  const [start, setStart] = useState(() => loadPrefs().dayStart);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const read = () => setStart(loadPrefs().dayStart);
    const id = setInterval(tick, 30_000);
    window.addEventListener(PREFS_EVENT, read);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      window.removeEventListener(PREFS_EVENT, read);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return { open: visitOpen({ hour: now.getHours(), minute: now.getMinutes() }, start), start: start || '08:00' };
}

/** Top of Today: who is visiting this morning. */
export function VisitCard() {
  const { state: s } = useGame();
  const { push } = useNav();
  const { open, start } = useClockAndStart();
  const scene = todayScene(s);
  const c = CHARACTERS[scene.character];
  if (!c) return null;
  if (!open) {
    return (
      <div className="card visit-card waiting">
        <span className="visit-knock" aria-hidden>🚪</span>
        <p className="small muted grow">Someone will knock at {start}, when your day starts.</p>
      </div>
    );
  }
  return (
    <button className={`card visit-card ${s.day.visit.seen ? '' : 'new'}`} onClick={() => push({ visit: true })} aria-label={`Morning visit from ${c.name}: read today's scene`}>
      <Silhouette c={c} size={56} />
      <span className="grow visit-text">
        <span className="visit-who">{s.day.visit.seen ? '' : '✨ '}{c.name} is here {scene.sample && <SampleTag />}</span>
        <span className="visit-line small">{scene.lines[0]}</span>
        <span className="visit-more small">Read today's scene ›</span>
      </span>
    </button>
  );
}

export function VisitSheet({ onClose }: { onClose: () => void }) {
  const { state: s, skin, apply } = useGame();
  const scene = todayScene(s);
  const c = CHARACTERS[scene.character];
  const shown = linesUnlocked(s);
  const toNext = stepsToNextLine(s);
  const quest = s.day.visit.sideQuest;
  const tid = s.day.spellToolIds[0];
  useEffect(() => { apply(markVisitSeen); }, [apply]);
  return (
    <div className="sheet visit-sheet" role="dialog" aria-label={`Today's scene with ${c?.name ?? ''}`}>
      <Backdrop />
      <div className="sheet-head">
        <button className="back" onClick={onClose} aria-label={skin.labels.close}>‹ {skin.labels.close}</button>
      </div>
      <div className="sheet-body">
        <div className="sheet-title">
          {c && <Silhouette c={c} size={110} />}
          <h1>{c?.name}</h1>
          <p className="muted small">{c?.about} {scene.sample && <SampleTag />}</p>
        </div>
        <div className="card scene-card">
          {scene.lines.slice(0, shown).map((l, i) => <p key={i} className="scene-line">{l}</p>)}
          {toNext !== null && (
            <p className="scene-locked small">🔒 Finish {toNext} more {toNext === 1 ? 'step' : 'steps'} of your 7 M's to hear what happens next.</p>
          )}
          {toNext === null && <p className="small good">You heard the whole scene. The next line comes in tonight's letter.</p>}
          {toNext === null && storyRanOut(s) && <p className="small muted">This is the last sample scene for now, more story is on the way.</p>}
        </div>
        <div className="card">
          <h2>📜 For today's Spell</h2>
          <p className="scene-spell">{fillTool(scene.spellLine, tid ? skin.tools[tid].name : '')}</p>
        </div>
        {scene.sideQuest && (
          <div className="card side-quest">
            <h2>🗺️ Optional side quest</h2>
            <p>{scene.sideQuest}</p>
            {quest === 'none' && (
              <div className="row gap">
                <button className="btn primary" disabled={s.day.ended} onClick={() => apply((x) => setSideQuest(x, 'accepted'))}>Accept</button>
                <span className="small muted">No pressure, skipping it is fine.</span>
              </div>
            )}
            {quest === 'accepted' && (
              <div className="row gap">
                <button className="btn primary" disabled={s.day.ended} onClick={() => apply((x) => setSideQuest(x, 'done'))}>✓ I did it</button>
                <button className="link small" disabled={s.day.ended} onClick={() => apply((x) => setSideQuest(x, 'none'))}>Not today</button>
              </div>
            )}
            {quest === 'done' && (
              <div className="row gap">
                <strong className="good">✓ Side quest done, +{SIDE_QUEST_JOULES} joules</strong>
                {!s.day.ended && <button className="link small" onClick={() => apply((x) => setSideQuest(x, 'accepted'))}>Undo</button>}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** One line on the Spell of the Day step: the visiting character flavours today's tool. */
export function SpellFlavour() {
  const { state: s, skin } = useGame();
  const scene = todayScene(s);
  const tid = s.day.spellToolIds[0];
  return (
    <p className="spell-flavour small">
      {fillTool(scene.spellLine, tid ? skin.tools[tid].name : '')} {scene.sample && <SampleTag />}
    </p>
  );
}
