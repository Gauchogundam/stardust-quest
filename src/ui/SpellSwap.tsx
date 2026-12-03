import { spellSwapOptions, swapSpellTool } from '../core';
import { Backdrop } from './common';
import { useGame } from './store';
import { useNav } from './nav';

/** A short list of about 5 tools to swap in as today's Spell of the Day. Not the full Toolbox. */
export function SpellSwap() {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const { push, goBack } = useNav();
  const ids = spellSwapOptions(s);
  const pick = (id: string) => {
    apply((x) => swapSpellTool(x, id));
    goBack();
  };
  return (
    <div className="sheet spell-swap" role="dialog" aria-label={L.spellSwapTitle}>
      <Backdrop />
      <div className="sheet-head">
        <button className="back" onClick={goBack} aria-label={L.close}>‹ {L.close}</button>
        <h2>{L.spellSwapTitle}</h2>
      </div>
      <div className="sheet-body">
        <p className="muted small">{L.spellSwapHint}</p>
        {ids.map((id) => {
          const copy = skin.tools[id];
          return (
            <div className="card tool-card" key={id}>
              <button className="tool-main" onClick={() => push({ toolId: id })} aria-label={copy.name}>
                <span className="step-icon" aria-hidden>{copy.icon}</span>
                <span className="grow">
                  <span className="step-name">{copy.name}</span>
                  <span className="step-sub">{copy.description}</span>
                </span>
              </button>
              <button className="btn small primary" onClick={() => pick(id)}>{L.spellUse}</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
