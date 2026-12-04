import { describe, expect, it } from 'vitest';
import raw from '../data/sampleContent.json';
import {
  CHEST_REWARDS, LETTERS, REWARD_TYPES, STARTING_PIECES, WARDROBE, createInitialState, endDay, letterForIndex, markStepDone,
  nextChestPiece, openChest, openEnvelope, STEP_IDS, type GameState,
} from '.';

const D = '2026-12-03';

function dayWithLevelUp(s: GameState): GameState {
  let x = s;
  for (const id of STEP_IDS) x = markStepDone(x, id);
  x = { ...x, levelJoules: 49 };
  return endDay(x);
}

describe('sample letters and chest contents', () => {
  it('everything in the data file is marked sample and there is no PLACEHOLDER text', () => {
    expect(LETTERS.length).toBeGreaterThanOrEqual(3);
    expect(LETTERS.every((l) => l.sample === true)).toBe(true);
    expect(new Set(LETTERS.map((l) => l.kind))).toEqual(new Set(['note', 'portal', 'sidequest']));
    expect(WARDROBE.every((p) => p.sample === true)).toBe(true);
    for (const t of REWARD_TYPES) expect(CHEST_REWARDS[t]?.sample).toBe(true);
    expect(JSON.stringify(raw)).not.toMatch(/PLACEHOLDER/);
  });
  it('letters come round in order and wrap', () => {
    expect(letterForIndex(0).id).toBe(LETTERS[0].id);
    expect(letterForIndex(LETTERS.length).id).toBe(LETTERS[0].id);
  });
  it('an opened envelope holds the next letter', () => {
    let s = dayWithLevelUp(createInitialState(D));
    s = openEnvelope(s, s.envelopes[0].id, () => 0);
    expect(s.envelopes[0].result?.letterId).toBe(LETTERS[0].id);
  });
  it('a chest adds the next wardrobe piece; start pieces are owned from day one', () => {
    let s = createInitialState(D);
    expect(s.wardrobe.owned).toEqual(STARTING_PIECES);
    expect(STARTING_PIECES.length).toBeGreaterThanOrEqual(4);
    s = dayWithLevelUp(s);
    s = openEnvelope(s, s.envelopes[0].id, () => 0);
    const first = nextChestPiece(s.wardrobe.owned)!;
    s = openChest(s, s.chests[0].id);
    expect(s.chests[0].pieceId).toBe(first.id);
    expect(s.wardrobe.owned).toContain(first.id);
    expect(nextChestPiece(s.wardrobe.owned)?.id).not.toBe(first.id);
  });
  it('once every piece is found, chests still open (just no piece)', () => {
    const all = WARDROBE.map((p) => p.id);
    expect(nextChestPiece(all)).toBeUndefined();
    let s: GameState = { ...createInitialState(D), wardrobe: { owned: all, looks: [], looksOnly: false } };
    s = dayWithLevelUp(s);
    s = openEnvelope(s, s.envelopes[0].id, () => 0);
    s = openChest(s, s.chests[0].id);
    expect(s.chests[0].opened).toBe(true);
    expect(s.chests[0].pieceId).toBeUndefined();
  });
});
