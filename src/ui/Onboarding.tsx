import { useState } from 'react';
import { DEFAULT_DAY_END, DEFAULT_DAY_START } from '../notify/prefs';
import { useNotify } from './notify';
import { Backdrop } from './common';
import { useGame } from './store';
import { useNav } from './nav';

/** First-run questions as short friendly steps. Every step can be skipped; everything is editable later in Me. */
export function Onboarding() {
  const { skin } = useGame();
  const L = skin.labels;
  const { prefs, perm, setPrefs, turnOn } = useNotify();
  const { nav, push, goBack, finishOnboard } = useNav();
  const step = nav.onboardStep ?? 0;
  const [start, setStart] = useState(prefs.dayStart ?? DEFAULT_DAY_START);
  const [end, setEnd] = useState(prefs.dayEnd ?? DEFAULT_DAY_END);
  if (prefs.onboarded || nav.onboardStep === null) return null;

  const later = () => { setPrefs({ onboarded: true }); finishOnboard(); };
  const finish = () => { setPrefs({ onboarded: true, dayStart: start, dayEnd: end }); finishOnboard(); };
  const back = () => goBack();
  const next = (n: number, extra?: Parameters<typeof setPrefs>[0]) => {
    if (extra) setPrefs(extra);
    push({ onboardStep: n });
  };
  const dots = (
    <div className="onboard-dots" aria-hidden>
      {[0, 1, 2, 3].map((i) => <i key={i} className={i === step ? 'on' : ''} />)}
    </div>
  );

  return (
    <div className="sheet onboarding" role="dialog" aria-label={L.obWelcomeTitle} style={{ zIndex: 40 }}>
      <Backdrop />
      <div className="sheet-body" style={{ justifyContent: 'center' }}>
        <div className="card center">
          {step > 0 && (
            <button type="button" className="link onboard-back" onClick={back} aria-label={L.obBack}>‹ {L.obBack}</button>
          )}
          {dots}
          {step === 0 && (
            <>
              <h1>{skin.icons.stardust} {L.obWelcomeTitle}</h1>
              <p>{L.obWelcomeBody}</p>
              <button className="btn primary big" onClick={() => next(1)}>{L.obNext}</button>
            </>
          )}
          {step === 1 && (
            <>
              <h2>{L.obStartTitle}</h2>
              <p className="muted small">{L.obStartHelp}</p>
              <input className="time-input" type="time" value={start} aria-label={L.obStartTitle} onChange={(e) => e.target.value && setStart(e.target.value)} />
              <button className="btn primary big" onClick={() => next(2, { dayStart: start })}>{L.obNext}</button>
            </>
          )}
          {step === 2 && (
            <>
              <h2>{L.obEndTitle}</h2>
              <p className="muted small">{L.obEndHelp}</p>
              <input className="time-input" type="time" value={end} aria-label={L.obEndTitle} onChange={(e) => e.target.value && setEnd(e.target.value)} />
              <button className="btn primary big" onClick={() => next(3, { dayEnd: end })}>{L.obNext}</button>
            </>
          )}
          {step === 3 && (
            <>
              <h2>{L.obRemindTitle}</h2>
              <p className="muted small">{L.obRemindBody}</p>
              {perm === 'default' && <button className="btn primary big" onClick={() => void turnOn()}>{L.obTurnOn}</button>}
              <button className={`btn big ${perm === 'default' ? '' : 'primary'}`} onClick={finish}>{L.obFinish}</button>
            </>
          )}
          <button className="link" onClick={later}>{L.obLater}</button>
        </div>
      </div>
    </div>
  );
}
