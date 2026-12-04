// Daily dress-up: today's outfit for the goal feeling, from a wardrobe that grows (start pieces + chest finds).
// Base joules never depend on what you wear. Some pieces add a small bonus on one step; non-bonus pieces are "Looks only".
import { STEP_IDS, type GameState, type StepId } from './types';
import { WARDROBE_SLOTS, pieceById, type WardrobePiece, type WardrobeSlot } from './content';

export const MAX_SAVED_LOOKS = 12;

const editable = (s: GameState) => !s.day.ended && s.day.steps.transformation.status !== 'done';

export const outfitChosen = (s: GameState) => Object.values(s.day.outfit.pieces).some(Boolean);

export const ownedPieces = (s: GameState, slot: WardrobeSlot): WardrobePiece[] =>
  s.wardrobe.owned.map(pieceById).filter((p): p is WardrobePiece => !!p && p.slot === slot);

export const wornPieces = (s: GameState): WardrobePiece[] =>
  WARDROBE_SLOTS.map((slot) => s.day.outfit.pieces[slot]).filter(Boolean).map((id) => pieceById(id)).filter((p): p is WardrobePiece => !!p);

/** Put a piece on (or take the slot off with null). Only pieces you own, only before the Mirror step is done. */
export function wearPiece(s: GameState, slot: WardrobeSlot, pieceId: string | null): GameState {
  if (!editable(s)) return s;
  const pieces = { ...s.day.outfit.pieces };
  if (pieceId === null) delete pieces[slot];
  else {
    const p = pieceById(pieceId);
    if (!p || p.slot !== slot || !s.wardrobe.owned.includes(pieceId)) return s;
    pieces[slot] = pieceId;
  }
  return { ...s, day: { ...s.day, outfit: { pieces } } };
}

/** Save today's outfit as a look for the current goal feeling. */
export function saveLook(s: GameState, name: string): GameState {
  if (!outfitChosen(s) || s.wardrobe.looks.length >= MAX_SAVED_LOOKS) return s;
  const clean = name.trim().slice(0, 40) || `${s.persona.goalFeeling || 'My'} look`;
  const id = `look${s.nextId}`;
  return {
    ...s,
    nextId: s.nextId + 1,
    wardrobe: { ...s.wardrobe, looks: [...s.wardrobe.looks, { id, name: clean, pieces: { ...s.day.outfit.pieces }, feeling: s.persona.goalFeeling }] },
  };
}

/** Wear a saved look again (pieces you no longer have are just skipped). */
export function wearLook(s: GameState, lookId: string): GameState {
  const look = s.wardrobe.looks.find((l) => l.id === lookId);
  if (!look || !editable(s)) return s;
  const pieces = Object.fromEntries(Object.entries(look.pieces).filter(([slot, id]) => pieceById(id)?.slot === slot && s.wardrobe.owned.includes(id)));
  return { ...s, day: { ...s.day, outfit: { pieces } } };
}

export function deleteLook(s: GameState, lookId: string): GameState {
  return { ...s, wardrobe: { ...s.wardrobe, looks: s.wardrobe.looks.filter((l) => l.id !== lookId) } };
}

/** Looks for today's feeling first, then the rest. */
export function looksForFeeling(s: GameState) {
  const f = s.persona.goalFeeling;
  return [...s.wardrobe.looks].sort((a, b) => Number(b.feeling === f) - Number(a.feeling === f));
}

/** "Looks only": hide the bonus numbers and just pick on style. Bonuses you happen to wear still count. */
export function setLooksOnly(s: GameState, on: boolean): GameState {
  return { ...s, wardrobe: { ...s.wardrobe, looksOnly: on } };
}

/** Bonus joules from what you wear today, paid for each bonus step that is done. */
export function outfitBonus(s: GameState): number {
  return wornPieces(s).reduce((sum, p) => (p.bonus && s.day.steps[p.bonus.step as StepId]?.status === 'done' ? sum + p.bonus.joules : sum), 0);
}

export const bonusSteps = (s: GameState): StepId[] => STEP_IDS.filter((id) => wornPieces(s).some((p) => p.bonus?.step === id));
