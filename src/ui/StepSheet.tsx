import { useEffect, useRef, useState } from 'react';
import {
  MOVEMENT_MOVE_COUNT, STAR_NOTE_MAX, STARDUST_MAX, STEP_RULES, VERSIONS, addStar, addTimedProgress, canComplete, canMarkDone,
  canUndoStep, completeStep, dayMultiplier, isVersionUnlocked, markStepDone, selectVersion, setStepData, startStep, stepBaseJoules, stepTarget,
  starsToday, undoStep, updateSettings, MUSIC_TRACKS, trackById, creditLine, MIRROR_ACTIONS, fillFeeling, mirrorKey, type MirrorAction, type StepId,
} from '../core';
import { Backdrop, Meter, SampleTag, StardustMini, mmss, round, useTicker } from './common';
import { TrackPlayer } from './MusicPlayer';
import { labelIsSample } from '../skins/magic/labels';
import { useGame } from './store';
import { useToast } from './toast';
import { useNav } from './nav';
import { PersonaCard } from './PersonaFlow';
import { SpellFlavour } from './Visit';
import { OutfitPicker } from './Wardrobe';

export function StepSheet({ id, onClose, onPickTools }: { id: StepId; onClose: () => void; onPickTools: () => void }) {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const { push } = useNav();
  const copy = skin.steps[id];
  const st = s.day.steps[id];
  const [more, setMore] = useState(false);
  const { showUndo, hide } = useToast();
  const prevStatus = useRef(st.status);
  useEffect(() => {
    if (prevStatus.current !== 'done' && st.status === 'done') {
      showUndo(copy.name, () => apply((x) => undoStep(x, id))); // undo also clears completedAt so a pending 5-min nudge is cancelled
      requestAnimationFrame(() => document.querySelector('.sheet-body .success')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    }
    prevStatus.current = st.status;
  }, [st.status, id, copy.name, apply, showUndo]);
  const now = () => new Date().toISOString();
  const doMarkDone = () => apply((x) => markStepDone(x, id, now()));
  const doComplete = () => apply((x) => completeStep(x, id, now()));
  const doUndo = () => { hide(); apply((x) => undoStep(x, id)); };

  return (
    <div className="sheet" role="dialog" aria-label={copy.name}>
      <Backdrop />
      <div className="sheet-head">
        <button className="back" onClick={onClose} aria-label={L.close}>‹ {L.close}</button>
        <StardustMini />
      </div>
      <div className="sheet-body">
        <div className="sheet-title">
          <span className="big-icon" aria-hidden>{copy.icon}</span>
          <h1>{copy.name}</h1>
          <p className="muted">{copy.summary} {copy.summarySample && <SampleTag />}</p>
          <button className="btn small more-btn" aria-expanded={more} onClick={() => setMore((m) => !m)}>
            {more ? L.lessButton : L.moreButton} {more ? '▴' : '▾'}
          </button>
        </div>
        {more && (
          <div className="card more" role="region" aria-label={L.moreButton}>
            <h2>{L.scienceTitle}</h2>
            <p className="small">{copy.more.science.text} {copy.more.science.sample && <SampleTag />}</p>
            <h2>{L.energeticTitle}</h2>
            <p className="small">{copy.more.energetic.text} {copy.more.energetic.sample && <SampleTag />}</p>
          </div>
        )}

        {id === 'spell' && <SpellBody onPickTools={onPickTools} />}

        <div className="card">
          <h2>{L.chooseVersion}</h2>
          <div className="versions" role="radiogroup" aria-label={L.chooseVersion}>
            {VERSIONS.map((v) => {
              const unlocked = isVersionUnlocked(s.level, v.id);
              const selected = st.version === v.id;
              return (
                <button
                  key={v.id}
                  role="radio"
                  aria-checked={selected}
                  className={`version ${selected ? 'on' : ''} ${unlocked ? '' : 'locked'}`}
                  disabled={!unlocked || st.status === 'done' || s.day.ended}
                  onClick={() => apply((x) => selectVersion(x, id, v.id))}
                >
                  <span className="version-mark" aria-hidden>{unlocked ? (selected ? '●' : '○') : skin.icons.locked}</span>
                  <span className="version-text">
                    <strong>{L.versionName(v.id)}</strong>
                    <span className="small">{copy.versions[v.id].text} {copy.versions[v.id].sample && <SampleTag />}</span>
                    {!unlocked && <em className="small">{L.versionUnlocksAt(v.unlockLevel)}</em>}
                  </span>
                </button>
              );
            })}
          </div>
          {st.status === 'started' && <p className="muted small">{L.versionSwitchNote}</p>}
        </div>

        {st.status === 'idle' && (
          <div className="card">
            <button className="btn primary big" disabled={s.day.ended} onClick={() => apply((x) => startStep(x, id))}>
              {L.begin}
            </button>
          </div>
        )}

        {id === 'transformation' && st.status === 'idle' && <PersonaCard edit={() => push({ persona: 0 })} />}
        {st.status !== 'idle' && id !== 'spell' && <Body id={id} />}
        {id === 'transformation' && st.status !== 'idle' && <PersonaCard edit={() => push({ persona: 0 })} />}

        {st.status === 'done' && (
          <div className="card success">
            <strong>✓ {L.stepDone}</strong>
            <p>{L.earned(stepBaseJoules(s, id), dayMultiplier(s), stepBaseJoules(s, id) * dayMultiplier(s))}</p>
            {canUndoStep(s, id) && (
              <>
                <button className="btn big" onClick={doUndo}>{L.undo}</button>
                <p className="muted small">{L.undoHint}</p>
              </>
            )}
          </div>
        )}
        {st.status === 'started' && canComplete(s, id) && (
          <button className="btn primary big" onClick={doComplete}>
            {L.markDone}
          </button>
        )}
        {canMarkDone(s, id) && (
          <div className="card">
            <button className="btn big" onClick={doMarkDone}>✓ {L.markAsDone}</button>
            <p className="muted small">{L.markAsDoneHint}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Body({ id }: { id: StepId }) {
  switch (id) {
    case 'meditate': return <MeditateBody />;
    case 'momentum': return <MomentumBody />;
    case 'elixir': return <ElixirBody />;
    case 'movement': return <MovementBody />;
    case 'transformation': return <TransformationBody />;
    case 'spell': return null;
    case 'starjar': return <StarJarBody />;
  }
}

/** Shared timer: runs while `running`, adds progress each second (60x with the tester setting). */
function useStepTimer(id: 'meditate' | 'momentum') {
  const { state: s, apply } = useGame();
  const [running, setRunning] = useState(false);
  const status = s.day.steps[id].status;
  const speed = s.settings.fastTimers ? 60 : 1;
  useEffect(() => {
    if (status !== 'started') setRunning(false);
  }, [status]);
  useTicker(running, () => apply((x) => addTimedProgress(x, id, speed, new Date().toISOString())));
  const target = stepTarget(s, id);
  const progress = s.day.steps[id].progress;
  return { running, setRunning, remaining: target - progress, fraction: progress / target, fast: s.settings.fastTimers, status };
}

function MeditateBody() {
  const { state: s, skin } = useGame();
  const L = skin.labels;
  const t = useStepTimer('meditate');
  const R = 54;
  const C = 2 * Math.PI * R;
  return (
    <div className="card center">
      <p className="small">{L.meditateHint}</p>
      <div className="ring">
        <svg viewBox="0 0 140 140" aria-hidden>
          <circle cx="70" cy="70" r={R} className="ring-track" />
          <circle cx="70" cy="70" r={R} className="ring-fill" strokeDasharray={C} strokeDashoffset={C * (1 - t.fraction)} transform="rotate(-90 70 70)" />
        </svg>
        <div className="ring-text" aria-label="Time left">{mmss(t.remaining)}</div>
      </div>
      <Meter value={s.day.stardust} max={STARDUST_MAX} color="var(--stardust)" label={`${skin.icons.stardust} ${L.energyLabel}`} right={`${round(s.day.stardust)} / ${STARDUST_MAX}`} />
      {t.status === 'started' && (
        <button className="btn primary big" onClick={() => t.setRunning(!t.running)}>
          {t.running ? L.timerPause : t.fraction > 0 ? L.timerResume : L.timerStart}
        </button>
      )}
      {t.fast && <p className="muted small">{L.fastTimerNote}</p>}
    </div>
  );
}

function MomentumBody() {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const t = useStepTimer('momentum');
  const Wand = skin.visuals.Wand;
  const [playing, setPlaying] = useState<string | null>(null);
  const picked = s.settings.musicTrackId;
  const ended = t.status === 'done';

  // The music stops when the step ends.
  useEffect(() => {
    if (ended) setPlaying(null);
  }, [ended]);

  return (
    <>
      <div className="card">
        <h2>{skin.icons.wand} {L.musicPick}</h2>
        <p className="muted small">{L.musicChoose}</p>
        <ul className="tracks">
          {MUSIC_TRACKS.map((x) => (
            <li key={x.id} className={`track ${picked === x.id ? 'on' : ''} ${playing === x.id ? 'playing' : ''}`}>
              <button className="track-pick" aria-pressed={picked === x.id} onClick={() => apply((g) => updateSettings(g, { musicTrackId: x.id }))}>
                <span className="step-name">{picked === x.id ? '● ' : '○ '}{x.title}</span>
                <span className="step-sub">{x.artist.replace(' (incompetech.com)', '')} · {mmss(x.seconds)}</span>
              </button>
              <button
                className="track-play"
                disabled={ended}
                aria-label={`${playing === x.id ? L.musicPause : L.musicPlay}: ${x.title}`}
                onClick={() => {
                  apply((g) => updateSettings(g, { musicTrackId: x.id }));
                  setPlaying(playing === x.id ? null : x.id);
                }}
              >
                {playing === x.id ? '❚❚' : '▶'}
              </button>
            </li>
          ))}
        </ul>
        <TrackPlayer track={playing ? trackById(playing) ?? null : null} onEnded={() => setPlaying(null)} />
        <Credits />
      </div>
      <div className="card center">
        <Wand charge={t.fraction} />
        <Meter value={t.fraction * 100} max={100} color="var(--wand)" label={`${skin.icons.wand} ${L.wandLabel}`} right={`${round(t.fraction * 100)}%`} />
        <p className="small muted">{L.wandHint} {labelIsSample('wandHint') && <SampleTag />}</p>
        {t.status === 'started' ? (
          <>
            <p className="big-time">{mmss(t.remaining)}</p>
            <button className="btn primary big" onClick={() => t.setRunning(!t.running)}>
              {t.running ? L.chargePause : t.fraction > 0 ? L.chargeResume : L.chargeStart}
            </button>
          </>
        ) : (
          <p className="good">{L.wandFull}</p>
        )}
        {t.fast && <p className="muted small">{L.fastTimerNote}</p>}
      </div>
    </>
  );
}

/** In-app credits note for the bundled songs (the license asks for credit). */
export function Credits() {
  const { skin } = useGame();
  const L = skin.labels;
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button className="link small" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{L.musicCreditsTitle} {open ? '▴' : '▾'}</button>
      {open && (
        <>
          <p className="small muted">{L.musicCreditsIntro}</p>
          <ul className="credits-list">
            {MUSIC_TRACKS.map((x) => (
              <li key={x.id}>
                {creditLine(x)} <a href={x.sourceUrl} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>Source</a> · <a href={x.licenseUrl} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>License</a>
              </li>
            ))}
          </ul>
          <p className="small muted">Sound effects (chimes): made live in the app with Web Audio, no recordings and no AI audio, so no credit is needed.</p>
        </>
      )}
    </div>
  );
}

function Check({ checked, label, sample, onChange }: { checked: boolean; label: string; sample?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label} {sample && <SampleTag />}</span>
    </label>
  );
}

function ElixirBody() {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const st = s.day.steps.elixir;
  const off = st.status === 'done';
  const set = (k: string) => (v: boolean) => apply((x) => setStepData(x, 'elixir', k, v));
  return (
    <div className="card">
      <label className="check"><input type="checkbox" disabled={off} checked={st.data.water === true} onChange={(e) => set('water')(e.target.checked)} /><span>💧 {L.waterLabel}</span></label>
      {stepTarget(s, 'elixir') >= 2 && <label className="check"><input type="checkbox" disabled={off} checked={st.data.food === true} onChange={(e) => set('food')(e.target.checked)} /><span>🍎 {L.foodLabel}</span></label>}
    </div>
  );
}

function MovementBody() {
  const { state: s, skin, apply } = useGame();
  const st = s.day.steps.movement;
  const moves = skin.steps.movement.moves ?? [];
  const n = STEP_RULES.movement.target[st.version];
  return (
    <div className="card">
      {Array.from({ length: Math.min(MOVEMENT_MOVE_COUNT, n) }, (_, i) => (
        <Check key={i} checked={st.data[`m${i}`] === true} label={moves[i]?.text ?? `Move ${i + 1}`} sample={moves[i]?.sample} onChange={(v) => st.status !== 'done' && apply((x) => setStepData(x, 'movement', `m${i}`, v))} />
      ))}
    </div>
  );
}

function TransformationBody() {
  const { state: s, apply } = useGame();
  const st = s.day.steps.transformation;
  const off = st.status === 'done' || s.day.ended;
  const actions = s.day.mirror.actionIds.map((id) => MIRROR_ACTIONS.find((a) => a.id === id)).filter((a): a is MirrorAction => !!a);
  const feeling = s.persona.goalFeeling;
  return (
    <>
    <OutfitPicker />
    <div className="card mirror-list">
      <h2>Stage {s.day.mirror.stage}</h2>
      <p className="muted small">
        {feeling ? <>Today's feeling: <strong>{feeling}</strong>. </> : null}Pick your outfit above, then check off everything here to unlock the next stage. If something is left over, the same stage comes back tomorrow.
      </p>
      {actions.length === 0 && <p className="muted small">No actions yet. Use Mark as done below once you have done your Mirror.</p>}
      {actions.map((a) => (
        <Check key={a.id} checked={st.data[mirrorKey(a.id)] === true} label={fillFeeling(a.text, feeling)} onChange={(v) => !off && apply((x) => setStepData(x, 'transformation', mirrorKey(a.id), v))} />
      ))}
    </div>
    </>
  );
}

function SpellBody({ onPickTools: _onPickTools }: { onPickTools: () => void }) {
  const { state: s, skin } = useGame();
  const L = skin.labels;
  const { push } = useNav();
  const off = s.day.steps.spell.status === 'done' || s.day.ended;
  const tid = s.day.spellToolIds[0];
  const copy = tid ? skin.tools[tid] : null;
  return (
    <div className="card">
      <h2>{L.spellChosenTitle}</h2>
      <SpellFlavour />
      {!copy && <p className="muted small">{L.spellNone}</p>}
      {copy && tid && (
        <button className="tool-main spell-pick" onClick={() => push({ toolId: tid })} aria-label={copy.name}>
          <span className="step-icon" aria-hidden>{copy.icon}</span>
          <span className="grow">
            <span className="step-name">{copy.name}</span>
            <span className="step-sub">{copy.description}</span>
          </span>
        </button>
      )}
      {!off && copy && (
        <button className="btn small" onClick={() => push({ spellSwap: true })}>{L.spellSwap}</button>
      )}
    </div>
  );
}

export function AddStarForm() {
  const { skin, apply } = useGame();
  const L = skin.labels;
  const [text, setText] = useState('');
  const submit = () => {
    if (!text.trim()) return;
    apply((x) => addStar(x, text));
    setText('');
  };
  return (
    <div className="star-form">
      <textarea
        className="input textarea"
        rows={4}
        value={text}
        maxLength={STAR_NOTE_MAX}
        placeholder={L.starPlaceholder}
        aria-label={L.starPlaceholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && submit()}
      />
      <div className="row">
        <span className="muted small grow">{text.length} / {STAR_NOTE_MAX}</span>
        <button className="btn small" onClick={submit}>{skin.icons.star} {L.starCatch}</button>
      </div>
    </div>
  );
}

function StarJarBody() {
  const { state: s, skin } = useGame();
  const L = skin.labels;
  const Jar = skin.visuals.Jar;
  return (
    <div className="card center">
      <Jar count={starsToday(s)} />
      <p className="small">{L.starsToday(starsToday(s), stepTarget(s, 'starjar'))}</p>
      <AddStarForm />
    </div>
  );
}
