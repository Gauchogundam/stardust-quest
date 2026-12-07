import { useState } from 'react';
import {
  WARDROBE, WARDROBE_SLOTS, deleteLook, looksForFeeling, outfitChosen, ownedPieces, pieceById, saveLook, setLooksOnly, wearLook, wearPiece,
  MAX_SAVED_LOOKS, type WardrobeSlot,
} from '../core';
import { SampleTag } from './common';
import { Character } from './Character';
import { useGame } from './store';

const SLOT_LABEL: Record<WardrobeSlot, string> = { top: 'Top', bottom: 'Bottom', shoes: 'Shoes', extra: 'Extra' };

/** Mirror step, part 1: pick today's outfit for the goal feeling. Placeholder art = colour swatches + emoji. */
export function OutfitPicker() {
  const { state: s, skin, apply } = useGame();
  const st = s.day.steps.transformation;
  const off = st.status === 'done' || s.day.ended;
  const feeling = s.persona.goalFeeling;
  const looksOnly = s.wardrobe.looksOnly;
  const [name, setName] = useState('');
  const left = WARDROBE.filter((p) => !s.wardrobe.owned.includes(p.id)).length;
  const looks = looksForFeeling(s);
  const worn = s.day.outfit.pieces;

  return (
    <div className="card wardrobe">
      <h2>👗 Today's outfit {outfitChosen(s) ? '✓' : ''}</h2>
      <p className="muted small">
        {feeling ? <>Dress for <strong>{feeling}</strong>. </> : 'Dress for how you want to feel today. '}
        Pick at least one piece. <SampleTag />
      </p>

      <div className="outfit-character"><Character persona={s.persona} worn={worn} height={190} /></div>
      <div className="outfit-preview" aria-label="Today's outfit">
        {WARDROBE_SLOTS.map((slot) => {
          const p = worn[slot] ? pieceById(worn[slot]) : undefined;
          return (
            <div key={slot} className={`preview-part ${slot} ${p ? 'on' : ''}`} style={p ? { background: p.color } : undefined}>
              <span aria-hidden>{p ? p.emoji : ''}</span>
              <span className="preview-label">{p ? p.name : SLOT_LABEL[slot]}</span>
            </div>
          );
        })}
      </div>

      <label className="setting looks-only">
        <input type="checkbox" checked={looksOnly} onChange={(e) => apply((x) => setLooksOnly(x, e.target.checked))} />
        <span><strong>Looks only</strong><em>Hide the bonuses and just pick what you love. Nothing is ever lost for picking a piece without a bonus.</em></span>
      </label>

      {WARDROBE_SLOTS.map((slot) => (
        <div key={slot} className="slot-row">
          <span className="slot-name">{SLOT_LABEL[slot]}</span>
          <div className="swatches" role="radiogroup" aria-label={SLOT_LABEL[slot]}>
            <button role="radio" aria-checked={!worn[slot]} className={`piece none ${!worn[slot] ? 'on' : ''}`} disabled={off} onClick={() => apply((x) => wearPiece(x, slot, null))}>
              <span className="swatch" aria-hidden>∅</span>
              <span className="piece-name">None</span>
            </button>
            {ownedPieces(s, slot).map((p) => (
              <button key={p.id} role="radio" aria-checked={worn[slot] === p.id} aria-label={p.name} className={`piece ${worn[slot] === p.id ? 'on' : ''}`} disabled={off} onClick={() => apply((x) => wearPiece(x, slot, p.id))}>
                <span className="swatch" style={{ background: p.color }} aria-hidden>{p.emoji}</span>
                <span className="piece-name">{p.name}</span>
                {!looksOnly && <span className={`piece-tag ${p.bonus ? 'bonus' : ''}`}>{p.bonus ? `+${p.bonus.joules} ${skin.steps[p.bonus.step].name}` : 'Looks only'}</span>}
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className="muted small">{left > 0 ? `${left} more pieces to find in level-up chests.` : 'You found every piece.'}</p>

      <div className="saved-looks">
        <h3>Saved looks</h3>
        {looks.length === 0 && <p className="muted small">Save an outfit you like to wear it again in one tap.</p>}
        <ul>
          {looks.map((l) => (
            <li key={l.id} className="look">
              <span className="look-swatches" aria-hidden>
                {WARDROBE_SLOTS.map((slot) => {
                  const p = l.pieces[slot] ? pieceById(l.pieces[slot]) : undefined;
                  return <span key={slot} className="mini-swatch" style={{ background: p ? p.color : 'transparent' }}>{p?.emoji}</span>;
                })}
              </span>
              <span className="grow">
                <span className="step-name">{l.name}</span>
                {l.feeling && <span className="step-sub">{l.feeling === feeling ? `For ${l.feeling} (today)` : `For ${l.feeling}`}</span>}
              </span>
              <button className="btn small" disabled={off} onClick={() => apply((x) => wearLook(x, l.id))}>Wear</button>
              <button className="link small" aria-label={`Delete ${l.name}`} onClick={() => apply((x) => deleteLook(x, l.id))}>✕</button>
            </li>
          ))}
        </ul>
        {outfitChosen(s) && s.wardrobe.looks.length < MAX_SAVED_LOOKS && (
          <div className="row gap save-look">
            <input className="input" value={name} maxLength={40} placeholder={`${feeling || 'My'} look`} aria-label="Look name" onChange={(e) => setName(e.target.value)} />
            <button className="btn small" onClick={() => { apply((x) => saveLook(x, name)); setName(''); }}>Save this look</button>
          </div>
        )}
      </div>
    </div>
  );
}
