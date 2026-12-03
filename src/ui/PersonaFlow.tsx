import { useEffect, useState } from 'react';
import {
  ABILITIES,
  LOOK_ACCESSORIES,
  LOOK_COLORS,
  LOOK_FACES,
  MAX_ABILITIES,
  NAME_MAX,
  PROBLEMS,
  completePersona,
  confirmGoal,
  personaStepReady,
  planMirrorDay,
  refreshSpellSuggestion,
  problemById,
  setPersonaLook,
  setPersonaName,
  toggleAbility,
  type PersonaState,
} from '../core';
import { Backdrop } from './common';
import { useGame } from './store';
import { useNav } from './nav';

const STEPS = 5;

export function PersonaAvatar({ persona, size = 96 }: { persona: PersonaState; size?: number }) {
  const { look } = persona;
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.52, background: look.color }} aria-hidden>
      <span>{look.face}</span>
      {look.accessory && <span className="avatar-acc" style={{ fontSize: size * 0.28 }}>{look.accessory}</span>}
    </span>
  );
}

/** Compact persona summary used on Me and on the Mirror step. */
export function PersonaCard({ edit }: { edit: () => void }) {
  const { state: s } = useGame();
  const p = s.persona;
  const prob = problemById(p.problemId);
  if (!p.complete) {
    return (
      <section className="card center persona-card">
        <h2>🪞 Build your persona</h2>
        <p className="muted small">Make a character: pick a name, abilities and a look, then choose the feeling you are reaching for.</p>
        <button className="btn primary big" onClick={edit}>Start building</button>
      </section>
    );
  }
  return (
    <section className="card persona-card">
      <div className="row">
        <PersonaAvatar persona={p} size={64} />
        <div className="grow">
          <h2>{p.name}</h2>
          <p className="small muted">{p.abilities.map((id) => ABILITIES.find((a) => a.id === id)?.name).filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <p className="small"><strong>Goal feeling:</strong> {p.goalFeeling}{prob ? <span className="muted"> (the opposite of {prob.title.toLowerCase()})</span> : null}</p>
      {p.goalLong && <p className="muted small">{p.goalLong}</p>}
      <button className="btn small" onClick={edit}>Edit persona</button>
    </section>
  );
}

export function PersonaFlow() {
  const { state: s, apply } = useGame();
  const { nav, push, goBack, finishPersona } = useNav();
  const step = nav.persona ?? 0;
  const p = s.persona;
  const [picked, setPicked] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);

  // Flip the card over shortly after it appears so the turn is visible.
  useEffect(() => {
    if (!picked) {
      setFlipped(false);
      return;
    }
    const t = setTimeout(() => setFlipped(true), 60);
    return () => clearTimeout(t);
  }, [picked]);

  const next = () => push({ persona: step + 1 });
  const dots = (
    <div className="onboard-dots" aria-hidden>
      {Array.from({ length: STEPS }, (_, i) => <i key={i} className={i === step ? 'on' : ''} />)}
    </div>
  );
  const pickedProblem = picked ? problemById(picked) : undefined;

  const yes = () => {
    if (!picked) return;
    apply((x) => confirmGoal(x, picked));
    setPicked(null);
    push({ persona: 4 });
  };
  const done = () => {
    apply((x) => refreshSpellSuggestion(planMirrorDay(completePersona(x))));
    finishPersona();
  };

  return (
    <div className="sheet persona-flow" role="dialog" aria-label="Build your persona" style={{ zIndex: 40 }}>
      <Backdrop />
      <div className="sheet-head">
        <button className="back" onClick={goBack} aria-label="Back">‹ Back</button>
        {dots}
      </div>
      <div className="sheet-body">
        {step === 0 && (
          <div className="card center">
            <PersonaAvatar persona={p} />
            <h1>What is their name?</h1>
            <p className="muted small">Like building a character in a game. You can change anything later in Me.</p>
            <input className="input" autoFocus value={p.name} maxLength={NAME_MAX} placeholder="Name" aria-label="Name" onChange={(e) => apply((x) => setPersonaName(x, e.target.value))} onKeyDown={(e) => e.key === 'Enter' && personaStepReady(p, 0) && next()} />
            <button className="btn primary big" disabled={!personaStepReady(p, 0)} onClick={next}>Next</button>
          </div>
        )}

        {step === 1 && (
          <div className="card">
            <h1 className="center">Pick abilities</h1>
            <p className="muted small center">Choose up to {MAX_ABILITIES} ({p.abilities.length}/{MAX_ABILITIES}).</p>
            <div className="pick-grid">
              {ABILITIES.map((a) => {
                const on = p.abilities.includes(a.id);
                return (
                  <button key={a.id} className={`pick ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => apply((x) => toggleAbility(x, a.id))}>
                    <span className="pick-icon" aria-hidden>{a.icon}</span>
                    <span>{a.name}</span>
                  </button>
                );
              })}
            </div>
            <button className="btn primary big" disabled={!personaStepReady(p, 1)} onClick={next}>Next</button>
          </div>
        )}

        {step === 2 && (
          <div className="card center">
            <h1>Choose a look</h1>
            <PersonaAvatar persona={p} size={112} />
            <p className="muted small">{p.name || 'Your persona'}</p>
            <div className="swatch-row" role="group" aria-label="Face">
              {LOOK_FACES.map((f) => (
                <button key={f} className={`swatch ${p.look.face === f ? 'on' : ''}`} aria-pressed={p.look.face === f} aria-label={`Face ${f}`} onClick={() => apply((x) => setPersonaLook(x, { face: f }))}>{f}</button>
              ))}
            </div>
            <div className="swatch-row" role="group" aria-label="Colour">
              {LOOK_COLORS.map((c) => (
                <button key={c} className={`swatch ${p.look.color === c ? 'on' : ''}`} aria-pressed={p.look.color === c} aria-label={`Colour ${c}`} style={{ background: c }} onClick={() => apply((x) => setPersonaLook(x, { color: c }))} />
              ))}
            </div>
            <div className="swatch-row" role="group" aria-label="Extra">
              {LOOK_ACCESSORIES.map((a) => (
                <button key={a || 'none'} className={`swatch ${p.look.accessory === a ? 'on' : ''}`} aria-pressed={p.look.accessory === a} aria-label={a ? `Extra ${a}` : 'No extra'} onClick={() => apply((x) => setPersonaLook(x, { accessory: a }))}>{a || '∅'}</button>
              ))}
            </div>
            <button className="btn primary big" onClick={next}>Next</button>
          </div>
        )}

        {step === 3 && (
          <>
            <div className="center">
              <h1>What feels most dominant in your life right now?</h1>
              <p className="muted small">Pick the one that fits best.</p>
            </div>
            {!pickedProblem && (
              <div className="problem-list">
                {PROBLEMS.map((pr) => (
                  <button key={pr.id} className={`problem ${p.problemId === pr.id ? 'on' : ''}`} onClick={() => setPicked(pr.id)}>
                    <strong>{pr.title}</strong>
                    <span className="muted small">{pr.label}</span>
                  </button>
                ))}
              </div>
            )}
            {pickedProblem && (
              <div className={`flip ${flipped ? 'flipped' : ''}`}>
                <div className="flip-inner">
                  <div className="flip-face flip-front">
                    <span className="muted small">You picked</span>
                    <h2 className="card-title">{pickedProblem.title}</h2>
                    <p className="small">{pickedProblem.label}</p>
                  </div>
                  <div className="flip-face flip-back" aria-hidden={!flipped}>
                    <span className="muted small">The opposite of {pickedProblem.title.toLowerCase()} is</span>
                    <h2 className="card-title opposite">{pickedProblem.oppositeTitle}</h2>
                    <p className="small">{pickedProblem.opposite}. {pickedProblem.line}</p>
                    <strong>Does that feel like what you’re reaching for?</strong>
                    <div className="row flip-actions">
                      <button className="btn primary grow" onClick={yes} tabIndex={flipped ? 0 : -1}>Yes</button>
                      <button className="btn grow" onClick={() => setPicked(null)} tabIndex={flipped ? 0 : -1}>Pick another</button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {step === 4 && (
          <div className="card center">
            <PersonaAvatar persona={p} size={112} />
            <h1>{p.name || 'Your persona'}</h1>
            <p className="small">{p.abilities.map((id) => `${ABILITIES.find((a) => a.id === id)?.icon ?? ''} ${ABILITIES.find((a) => a.id === id)?.name ?? ''}`).join('  ·  ')}</p>
            <p><strong>Goal feeling:</strong> {p.goalFeeling || '—'}</p>
            {p.goalLong && <p className="muted small">{p.goalLong}</p>}
            <p className="muted small">The Toolbox will show tools that support this first.</p>
            <button className="btn primary big" disabled={!p.goalFeeling || !p.name.trim() || p.abilities.length === 0} onClick={done}>Done</button>
          </div>
        )}
      </div>
    </div>
  );
}
