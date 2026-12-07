import { useState } from 'react';
import {
  ABILITIES, DETAIL_FIELDS, ITEM_MAX, WARDROBE_SLOTS, applySuggestion, detailFilled, detailSummary, detailsFilledCount, ownedPieces, problemById,
  setDetailText, toggleDetailItem, wearPiece, type DetailField, type WardrobeSlot,
} from '../core';
import { SampleTag } from './common';
import { Character } from './Character';
import { useGame } from './store';

const SLOT_LABEL: Record<WardrobeSlot, string> = { top: 'Top', bottom: 'Bottom', shoes: 'Shoes', extra: 'Extra' };

/** Top of Me: the character wearing today's outfit, a quick dress and undress row, and the persona details to fill out. */
export function MePersona({ edit }: { edit: () => void }) {
  const { state: s, apply } = useGame();
  const p = s.persona;
  const prob = problemById(p.problemId);
  const worn = s.day.outfit.pieces;
  const locked = s.day.ended || s.day.steps.transformation.status === 'done';
  const filled = detailsFilledCount(p);

  return (
    <section className="card persona-card me-persona" data-me="persona">
      <div className="me-persona-top">
        <Character persona={p} worn={worn} height={210} />
        <div className="grow me-persona-text">
          {p.complete ? (
            <>
              <h2>{p.name}</h2>
              {p.pronouns && <p className="small muted">{p.pronouns}</p>}
              <p className="small muted">{p.abilities.map((id) => ABILITIES.find((a) => a.id === id)?.name).filter(Boolean).join(' · ')}</p>
              <p className="small"><strong>Goal feeling:</strong> {p.goalFeeling}{prob ? <span className="muted"> (the opposite of {prob.title.toLowerCase()})</span> : null}</p>
              {p.becoming && <p className="small becoming">“{p.becoming}”</p>}
              <button className="btn small" onClick={edit}>Edit persona</button>
            </>
          ) : (
            <>
              <h2>🪞 Build your persona</h2>
              <p className="muted small">Pick a name, abilities and a look, then the feeling you are reaching for.</p>
              <button className="btn primary" onClick={edit}>Start building</button>
            </>
          )}
        </div>
      </div>

      <div className="dress" aria-label="What your character is wearing">
        <h3>Wearing today</h3>
        {WARDROBE_SLOTS.map((slot) => {
          const owned = ownedPieces(s, slot);
          return (
            <div key={slot} className="dress-row">
              <span className="slot-name">{SLOT_LABEL[slot]}</span>
              <div className="dress-chips" role="radiogroup" aria-label={SLOT_LABEL[slot]}>
                <button role="radio" aria-checked={!worn[slot]} className={`chip ${!worn[slot] ? 'on' : ''}`} disabled={locked} data-unequip={slot} onClick={() => apply((x) => wearPiece(x, slot, null))}>None</button>
                {owned.map((pc) => (
                  <button key={pc.id} role="radio" aria-checked={worn[slot] === pc.id} aria-label={pc.name} className={`chip ${worn[slot] === pc.id ? 'on' : ''}`} disabled={locked} data-piece={pc.id} onClick={() => apply((x) => wearPiece(x, slot, pc.id))}>
                    <span aria-hidden className="chip-dot" style={{ background: pc.color }} />{pc.name}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {locked && <p className="muted small">Today's outfit is locked in once the Transformation Spell is done. Tomorrow you can change it.</p>}
      </div>

      <PersonaDetailsEditor filled={filled} />
    </section>
  );
}

function PersonaDetailsEditor({ filled }: { filled: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const { state: s } = useGame();
  const p = s.persona;
  return (
    <div className="details" data-me="persona-details">
      <h3>More about you <span className="muted small">{filled} of {DETAIL_FIELDS.length}</span></h3>
      <p className="muted small">All optional. Tap a row to fill it in, or tap a suggestion.</p>
      <ul className="detail-list">
        {DETAIL_FIELDS.map((f) => {
          const isOpen = open === f.key;
          const summary = detailSummary(p, f.key);
          return (
            <li key={f.key} className={isOpen ? 'open' : ''}>
              <button className="detail-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : f.key)}>
                <span className="detail-label">{detailFilled(p, f.key) ? '✓ ' : ''}{f.label}</span>
                <span className="detail-value">{summary || 'Add'}</span>
              </button>
              {isOpen && <DetailEditor field={f} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function DetailEditor({ field: f }: { field: DetailField }) {
  const { state: s, apply } = useGame();
  const p = s.persona;
  const [own, setOwn] = useState('');
  const list = f.kind === 'pick' ? (p[f.key as 'values' | 'strengths'] as string[]) : [];
  const text = f.kind === 'pick' ? '' : (p[f.key] as string);
  const chosen = (x: string) => (f.kind === 'pick' ? list.some((y) => y.toLowerCase() === x.toLowerCase()) : text.trim().toLowerCase() === x.toLowerCase() || (f.kind === 'text-add' && text.toLowerCase().split(',').map((y) => y.trim()).includes(x.toLowerCase())));
  const addOwn = () => {
    if (!own.trim()) return;
    apply((x) => toggleDetailItem(x, f.key as 'values' | 'strengths', own));
    setOwn('');
  };
  return (
    <div className="detail-editor">
      <p className="muted small">{f.hint}</p>
      {f.kind === 'pick' ? (
        <>
          <div className="chip-row" aria-label={`Your ${f.label.toLowerCase()}`}>
            {list.map((x) => (
              <button key={x} className="chip on" aria-pressed onClick={() => apply((y) => toggleDetailItem(y, f.key as 'values' | 'strengths', x))}>{x} ✕</button>
            ))}
            {list.length === 0 && <span className="muted small">{`None picked yet (up to ${f.max}).`}</span>}
          </div>
          <div className="row gap own-row">
            <input className="input" value={own} maxLength={ITEM_MAX} placeholder="Type your own" aria-label={`Add your own ${f.label.toLowerCase()}`} disabled={list.length >= f.max} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addOwn()} />
            <button className="btn small" disabled={!own.trim() || list.length >= f.max} onClick={addOwn}>Add</button>
          </div>
        </>
      ) : (
        <input className="input" value={text} maxLength={f.max} aria-label={f.label} placeholder={f.label} onChange={(e) => apply((x) => setDetailText(x, f.key, e.target.value))} />
      )}
      <div className="chip-row suggestions" aria-label="Suggestions">
        {f.suggestions.map((x) => (
          <button key={x} className={`chip suggest ${chosen(x) ? 'on' : ''}`} aria-pressed={chosen(x)} onClick={() => apply((y) => applySuggestion(y, f.key, x))}>{x}</button>
        ))}
      </div>
      {f.sample && <p className="small muted">Suggestions are sample ideas <SampleTag /></p>}
    </div>
  );
}
