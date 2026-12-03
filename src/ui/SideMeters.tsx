import { useState } from 'react';
import { STARDUST_MAX, stepTarget, wandCharged } from '../core';
import { Popup } from './Popup';
import { useGame } from './store';

/** Slim vertical bars on the left (energy) and right (wand) screen edges. No text; tap one for a short explanation. */
export function SideMeters() {
  const { state: s, skin } = useGame();
  const L = skin.labels;
  const [open, setOpen] = useState<null | 'energy' | 'wand'>(null);
  const energy = Math.max(0, Math.min(1, s.day.stardust / STARDUST_MAX));
  const mom = s.day.steps.momentum;
  const lit = wandCharged(s);
  const wand = lit ? 1 : Math.max(0, Math.min(1, mom.progress / stepTarget(s, 'momentum')));
  const pct = (f: number) => Math.round(f * 100);

  return (
    <>
      <button type="button" className="side-meter left" aria-label={`${L.energyPopupTitle}: ${pct(energy)}%`} onClick={() => setOpen('energy')}>
        <span className="side-icon" aria-hidden>{skin.icons.stardust}</span>
        <span className="side-track"><span className="side-fill energy" style={{ height: `${pct(energy)}%` }} /></span>
      </button>
      <button type="button" className={`side-meter right ${lit ? 'lit' : ''}`} aria-label={`${L.wandPopupTitle}: ${pct(wand)}%`} onClick={() => setOpen('wand')}>
        <span className="side-icon" aria-hidden>{skin.icons.wand}</span>
        <span className="side-track"><span className="side-fill wand" style={{ height: `${pct(wand)}%` }} /></span>
      </button>
      {open === 'energy' && <Popup title={`${skin.icons.stardust} ${L.energyPopupTitle}`} body={L.energyPopupBody} detail={`${pct(energy)}%`} closeLabel={L.popupClose} onClose={() => setOpen(null)} />}
      {open === 'wand' && <Popup title={`${skin.icons.wand} ${L.wandPopupTitle}`} body={L.wandPopupBody} detail={lit ? L.wandFull : `${pct(wand)}%`} closeLabel={L.popupClose} onClose={() => setOpen(null)} />}
    </>
  );
}
