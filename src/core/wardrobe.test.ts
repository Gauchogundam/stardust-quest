import { describe, expect, it } from 'vitest';
import {
  MAX_SAVED_LOOKS, WARDROBE, completeStep, confirmGoal, createInitialState, dayJoules, deleteLook, endDay, looksForFeeling, markStepDone, mirrorKey,
  outfitBonus, outfitChosen, ownedPieces, saveLook, setLooksOnly, setStepData, startStep, stepTarget, wearLook, wearPiece, PROBLEMS,
  type GameState,
} from '.';

const D = '2026-12-03';
const fresh = () => createInitialState(D);

describe('daily dress-up wardrobe', () => {
  it('starts with a few owned pieces per slot; chest pieces are not owned yet', () => {
    const s = fresh();
    for (const slot of ['top', 'bottom', 'shoes', 'extra'] as const) expect(ownedPieces(s, slot).length).toBeGreaterThanOrEqual(2);
    expect(s.wardrobe.owned).not.toContain('w-shoes-jelly');
  });
  it('wears only owned pieces in the right slot, and slots can be cleared', () => {
    let s = wearPiece(fresh(), 'top', 'w-top-tee');
    expect(s.day.outfit.pieces.top).toBe('w-top-tee');
    expect(wearPiece(s, 'top', 'w-top-windbreaker')).toBe(s); // not owned yet
    expect(wearPiece(s, 'shoes', 'w-top-tee')).toBe(s); // wrong slot
    s = wearPiece(s, 'top', null);
    expect(outfitChosen(s)).toBe(false);
  });
  it('the Mirror step = outfit first, then the checklist; Mark as done still works without an outfit', () => {
    let s = startStep(fresh(), 'transformation');
    expect(stepTarget(s, 'transformation')).toBe(1 + s.day.mirror.actionIds.length);
    s = wearPiece(s, 'top', 'w-top-sweater');
    for (const id of s.day.mirror.actionIds) s = setStepData(s, 'transformation', mirrorKey(id), true);
    s = completeStep(s, 'transformation');
    expect(s.day.steps.transformation.status).toBe('done');
    expect(wearPiece(s, 'top', 'w-top-tee')).toBe(s); // locked once done
    expect(markStepDone(fresh(), 'transformation').day.steps.transformation.status).toBe('done');
  });
  it('bonus pieces add a small bonus when their step is done; non-bonus (looks only) pieces never cost anything', () => {
    const owned: GameState = { ...fresh(), wardrobe: { owned: WARDROBE.map((p) => p.id), looks: [], looksOnly: false } };
    const plain = markStepDone(wearPiece(owned, 'shoes', 'w-shoes-boots'), 'elixir');
    const noOutfit = markStepDone(owned, 'elixir');
    expect(dayJoules(plain).base).toBe(dayJoules(noOutfit).base); // style is never punished
    const jelly = wearPiece(owned, 'shoes', 'w-shoes-jelly'); // +3 on Elixir
    expect(outfitBonus(jelly)).toBe(0); // Elixir not done yet
    const done = markStepDone(jelly, 'elixir');
    expect(outfitBonus(done)).toBe(3);
    expect(dayJoules(done).base).toBe(dayJoules(noOutfit).base + 3);
    expect(endDay(done).envelopes[0].base).toBe(dayJoules(done).base);
  });
  it('Looks only hides the numbers but keeps any bonus you wear', () => {
    let s = setLooksOnly(fresh(), true);
    expect(s.wardrobe.looksOnly).toBe(true);
    s = markStepDone(wearPiece(s, 'extra', 'w-extra-walkman'), 'momentum'); // start piece with +2 on Momentum
    expect(outfitBonus(s)).toBe(2);
  });
  it('saves looks for the goal feeling, reuses them, lists this feeling first, and deletes', () => {
    let s = confirmGoal(fresh(), PROBLEMS[0].id);
    expect(saveLook(s, 'x')).toBe(s); // nothing worn yet
    s = wearPiece(wearPiece(s, 'top', 'w-top-sweater'), 'shoes', 'w-shoes-boots');
    s = saveLook(s, '');
    const look = s.wardrobe.looks[0];
    expect(look.feeling).toBe(s.persona.goalFeeling);
    expect(look.name).toContain('look');
    const other = { ...s, persona: { ...s.persona, goalFeeling: 'Something else' } };
    const s2 = saveLook(wearPiece(other, 'top', 'w-top-tee'), 'Comfy');
    expect(looksForFeeling(s2)[0].feeling).toBe('Something else');
    // Tomorrow: wear the saved look again in one tap
    const tomorrow = { ...s, day: { ...s.day, outfit: { pieces: {} } } };
    expect(wearLook(tomorrow, look.id).day.outfit.pieces).toEqual({ top: 'w-top-sweater', shoes: 'w-shoes-boots' });
    expect(deleteLook(s, look.id).wardrobe.looks).toHaveLength(0);
  });
  it('caps saved looks', () => {
    let s = wearPiece(fresh(), 'top', 'w-top-tee');
    for (let i = 0; i < MAX_SAVED_LOOKS + 3; i++) s = saveLook(s, `L${i}`);
    expect(s.wardrobe.looks).toHaveLength(MAX_SAVED_LOOKS);
  });
});
