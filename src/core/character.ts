// The character figure: which worn piece goes in which layer, and the art settings for each piece.
// Art lives in src/data/characterArt.json (placeholder shapes now; an image path per piece for Katja's own art later).
import art from '../data/characterArt.json';
import { WARDROBE_SLOTS, pieceById, type WardrobePiece, type WardrobeSlot } from './content';

export interface SlotBox { x: number; y: number; w: number; h: number }
export interface PieceArt { shape: string; image: string }

export const FIGURE_SIZE = { w: 120, h: 230 };
export const SLOT_BOX = art.slots as Record<WardrobeSlot, SlotBox>;
export const FIGURE_IMAGE: string = art.figure.image;

/** Back to front: bottoms and shoes first, then the top over them, then the extra (hair, ears, brooch, belt) on top. */
export const LAYER_ORDER: WardrobeSlot[] = ['bottom', 'shoes', 'top', 'extra'];

export function pieceArt(id: string): PieceArt {
  const a = (art.pieces as Record<string, Partial<PieceArt>>)[id];
  const p = pieceById(id);
  return { shape: a?.shape || (p ? `generic-${p.slot}` : 'generic-extra'), image: a?.image || '' };
}

/** The worn pieces in drawing order (only pieces that exist; an unknown id in a save is skipped). */
export function layersFor(worn: Partial<Record<WardrobeSlot, string>>): { slot: WardrobeSlot; piece: WardrobePiece; art: PieceArt }[] {
  const out: { slot: WardrobeSlot; piece: WardrobePiece; art: PieceArt }[] = [];
  for (const slot of LAYER_ORDER) {
    const id = worn[slot];
    const piece = id ? pieceById(id) : undefined;
    if (piece && piece.slot === slot) out.push({ slot, piece, art: pieceArt(piece.id) });
  }
  return out;
}

export const allSlotsKnown = () => WARDROBE_SLOTS.every((s) => !!SLOT_BOX[s]);
