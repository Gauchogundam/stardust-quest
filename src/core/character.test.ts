import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { LAYER_ORDER, SLOT_BOX, WARDROBE, WARDROBE_SLOTS, createInitialState, layersFor, pieceArt, wearPiece } from '.';

const fresh = () => createInitialState('2026-12-07');

describe('character clothing layers', () => {
  it('has a drawing slot for every wardrobe slot and a fixed back-to-front order', () => {
    for (const slot of WARDROBE_SLOTS) expect(SLOT_BOX[slot].w).toBeGreaterThan(0);
    expect([...LAYER_ORDER].sort()).toEqual([...WARDROBE_SLOTS].sort());
    expect(LAYER_ORDER.indexOf('top')).toBeGreaterThan(LAYER_ORDER.indexOf('bottom'));
    expect(LAYER_ORDER[LAYER_ORDER.length - 1]).toBe('extra');
  });

  it('every wardrobe piece has art settings with an empty image path Katja can fill in', () => {
    const raw = JSON.parse(readFileSync('src/data/characterArt.json', 'utf8'));
    expect(raw._readme).toMatch(/image/);
    for (const p of WARDROBE) {
      expect(raw.pieces[p.id], p.id).toBeTruthy();
      expect(raw.pieces[p.id]).toHaveProperty('image');
      expect(pieceArt(p.id).shape).not.toMatch(/^generic/);
    }
  });

  it('the worn pieces come out in drawing order, whatever order they were put on', () => {
    const worn = { extra: 'w-extra-scrunchie', top: 'w-top-tee', shoes: 'w-shoes-boots', bottom: 'w-bottom-jeans' } as const;
    expect(layersFor(worn).map((l) => l.slot)).toEqual(['bottom', 'shoes', 'top', 'extra']);
  });

  it('skips an unknown id or a piece in the wrong slot instead of breaking', () => {
    expect(layersFor({ top: 'nope', shoes: 'w-top-tee' }).length).toBe(0);
  });

  it('putting a piece on adds its layer and unequip (None) takes it off again', () => {
    let s = fresh();
    s = wearPiece(s, 'top', 'w-top-sweater');
    s = wearPiece(s, 'bottom', 'w-bottom-skirt');
    expect(layersFor(s.day.outfit.pieces).map((l) => l.piece.id)).toEqual(['w-bottom-skirt', 'w-top-sweater']);
    s = wearPiece(s, 'top', null);
    expect(layersFor(s.day.outfit.pieces).map((l) => l.piece.id)).toEqual(['w-bottom-skirt']);
    s = wearPiece(s, 'bottom', null);
    expect(layersFor(s.day.outfit.pieces)).toEqual([]);
  });

  it("can't put on a piece that isn't owned yet (a chest piece shows only after it is won)", () => {
    const locked = WARDROBE.find((p) => !p.start)!;
    const s = fresh();
    expect(wearPiece(s, locked.slot, locked.id)).toBe(s);
    const won = { ...s, wardrobe: { ...s.wardrobe, owned: [...s.wardrobe.owned, locked.id] } };
    expect(layersFor(wearPiece(won, locked.slot, locked.id).day.outfit.pieces).map((l) => l.piece.id)).toEqual([locked.id]);
  });
});
