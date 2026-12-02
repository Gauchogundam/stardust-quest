import { useEffect, useState } from 'react';
import {
  MOVEMENT_MOVE_COUNT, STARDUST_MAX, STEP_RULES, addStar, addTimedProgress, canAfford, canComplete, chooseSpell,
  completeStep, dayMultiplier, selectVersion, setStepData, startStep, stepBaseJoules, stepCost, stepTarget, starsToday,
  updateSettings, parseMusicLink, type StepId, type Version,
} from '../core';
import { InfoButton, Meter, Segmented, mmss, round, useTicker } from './common';
import { useGame } from './store';

export function StepSheet({ id, onClose }: { id: StepId; onClose: () => void }) {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const copy = skin.steps[id];
  const st = s.day.steps[id];
  const cost = stepCost(id);
  const afford = canAfford(s, cost);

  return (
    <div className="sheet" role="dialog" aria-label={copy.name}>
      <div className="sheet-head">
        <button className="back" onClick={onClose} aria-label={L.close}>‹ {L.close}</button>
        <InfoButton label={`${L.infoLabel}: ${copy.name}`} title={L.whyTitle} text={copy.why} icon={skin.icons.info} />
      </div>
      <div className="sheet-body">
        <div className="sheet-title">
          <span className="big-icon" aria-hidden>{copy.icon}</span>
          <h1>{copy.name}</h1>
          <p className="muted">{copy.summary}</p>
        </div>

        <div className="card">
          <h2>{L.chooseVersion}</h2>
          <Segmented<Version>
            value={st.version}
            disabled={st.status !== 'idle' || s.day.ended}
            onChange={(v) => apply((x) => selectVersion(x, id, v))}
            options={[
              { id: 'short', label: L.versionShort },
              { id: 'long', label: L.versionLong },
            ]}
          />
          <p className="small">{st.version === 'short' ? copy.short : copy.long}</p>
          {st.status !== 'idle' && <p className="muted small">{L.versionLocked}</p>}
        </div>

        {st.status === 'idle' && (
          <div className="card">
            <button className="btn primary big" disabled={s.day.ended || !afford} onClick={() => apply((x) => startStep(x, id))}>
              {L.begin(cost)}
            </button>
            {!afford && <p className="warn small">{L.notEnoughStardust(cost)}</p>}
          </div>
        )}

        {st.status !== 'idle' && <Body id={id} />}

        {st.status === 'done' && (
          <div className="card success">
            <strong>✓ {L.stepDone}</strong>
            <p>{L.earned(stepBaseJoules(s, id), dayMultiplier(s), stepBaseJoules(s, id) * dayMultiplier(s))}</p>
          </div>
        )}
        {st.status === 'started' && canComplete(s, id) && (
          <button className="btn primary big" onClick={() => apply((x) => completeStep(x, id))}>
            {L.markDone}
          </button>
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
    case 'spell': return <SpellBody />;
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
  useTicker(running, () => apply((x) => addTimedProgress(x, id, speed)));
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
  const [draft, setDraft] = useState(s.settings.musicUrl);
  const [error, setError] = useState(false);
  const embed = parseMusicLink(s.settings.musicUrl);
  const Wand = skin.visuals.Wand;

  const save = () => {
    if (!draft.trim()) return;
    if (parseMusicLink(draft).kind === 'invalid') return setError(true);
    setError(false);
    apply((x) => updateSettings(x, { musicUrl: draft.trim() }));
  };

  return (
    <>
      <div className="card">
        <h2>{skin.icons.wand} {L.musicTitle}</h2>
        <div className="row">
          <input className="input grow" value={draft} placeholder={L.musicPlaceholder} aria-label={L.musicPlaceholder} onChange={(e) => { setDraft(e.target.value); setError(false); }} onKeyDown={(e) => e.key === 'Enter' && save()} />
          <button className="btn small" onClick={save}>{L.musicSave}</button>
        </div>
        {error && <p className="warn small">{L.musicInvalid}</p>}
        {embed.kind === 'invalid' ? (
          <p className="muted small">{L.musicNone}</p>
        ) : (
          <>
            <iframe
              className={`embed ${embed.kind}`}
              title="Music player"
              src={embed.src}
              height={embed.kind === 'spotify' ? 152 : 200}
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
            <button className="link small" onClick={() => { setDraft(''); apply((x) => updateSettings(x, { musicUrl: '' })); }}>{L.musicClear}</button>
          </>
        )}
      </div>
      <div className="card center">
        <Wand charge={t.fraction} />
        <Meter value={t.fraction * 100} max={100} color="var(--wand)" label={`${skin.icons.wand} ${L.wandLabel}`} right={`${round(t.fraction * 100)}%`} />
        <p className="small muted">{L.wandHint}</p>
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

function Check({ checked, label, onChange }: { checked: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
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
      {st.version === 'long' && <label className="check"><input type="checkbox" disabled={off} checked={st.data.food === true} onChange={(e) => set('food')(e.target.checked)} /><span>🍎 {L.foodLabel}</span></label>}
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
        <Check key={i} checked={st.data[`m${i}`] === true} label={moves[i] ?? `Move ${i + 1}`} onChange={(v) => st.status !== 'done' && apply((x) => setStepData(x, 'movement', `m${i}`, v))} />
      ))}
    </div>
  );
}

function TransformationBody() {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const st = s.day.steps.transformation;
  const off = st.status === 'done';
  return (
    <div className="card">
      <label className="field">
        <span>{L.feelLabel}</span>
        <input className="input" disabled={off} value={String(st.data.feel ?? '')} placeholder={L.feelPlaceholder} onChange={(e) => apply((x) => setStepData(x, 'transformation', 'feel', e.target.value))} />
      </label>
      {st.version === 'long' && (
        <label className="field">
          <span>{L.outfitLabel}</span>
          <input className="input" disabled={off} value={String(st.data.outfit ?? '')} placeholder={L.outfitPlaceholder} onChange={(e) => apply((x) => setStepData(x, 'transformation', 'outfit', e.target.value))} />
        </label>
      )}
    </div>
  );
}

function SpellBody() {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const off = s.day.steps.spell.status === 'done';
  const unlocked = Object.entries(s.tools).filter(([, t]) => t.unlocked);
  const chosen = s.day.spellToolId;
  return (
    <div className="card">
      <h2>{L.spellPick}</h2>
      <div className="chips">
        {unlocked.map(([tid, t]) => (
          <button key={tid} disabled={off} className={`chip ${chosen === tid ? 'on' : ''}`} onClick={() => apply((x) => chooseSpell(x, tid))}>
            {skin.tools[tid].icon} {skin.tools[tid].name}{t.starred ? ` ${skin.icons.starTool}` : ''}
          </button>
        ))}
      </div>
      {chosen ? (
        <p className="spell-today"><strong>{L.spellToday}:</strong> {skin.tools[chosen].icon} {skin.tools[chosen].name}</p>
      ) : (
        <p className="muted small">{L.spellEmpty}</p>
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
    <div className="row">
      <input className="input grow" value={text} maxLength={140} placeholder={L.starPlaceholder} aria-label={L.starPlaceholder} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
      <button className="btn small" onClick={submit}>{skin.icons.star} {L.starCatch}</button>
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
