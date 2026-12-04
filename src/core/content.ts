// Letters, chest rewards, wardrobe pieces (and later story scenes) come from one editable data file:
// src/data/sampleContent.json. Everything there is SAMPLE text for Katja to replace.
import content from '../data/sampleContent.json';
import type { RewardType, StepId } from './types';

export type LetterKind = 'note' | 'portal' | 'sidequest';
export interface Letter { id: string; kind: LetterKind; sample: boolean; title: string; text: string; from?: string }
export interface ChestReward { sample: boolean; title: string; text: string }
export type WardrobeSlot = 'top' | 'bottom' | 'shoes' | 'extra';
export interface WardrobePiece {
  id: string;
  slot: WardrobeSlot;
  name: string;
  emoji: string;
  color: string;
  sample: boolean;
  /** owned from the start; the rest come from chests in list order */
  start?: boolean;
  /** small optional bonus: extra joules on that step when it is done while wearing this */
  bonus?: { step: StepId; joules: number };
}

export const LETTERS = content.letters as Letter[];
export const CHEST_REWARDS = content.chests as Record<RewardType, ChestReward>;
export const WARDROBE = content.wardrobe as WardrobePiece[];
export const WARDROBE_SLOTS: WardrobeSlot[] = ['top', 'bottom', 'shoes', 'extra'];
export const STARTING_PIECES = WARDROBE.filter((p) => p.start).map((p) => p.id);

export const pieceById = (id: string) => WARDROBE.find((p) => p.id === id);
export const letterById = (id: string) => LETTERS.find((l) => l.id === id);

/** Letters come round in order: the nth opened envelope gets letter n (wrapping when the list runs out). */
export const letterForIndex = (n: number): Letter => LETTERS[((n % LETTERS.length) + LETTERS.length) % LETTERS.length];

/** The next wardrobe piece a chest gives: the first one in the list not owned yet (none once all are owned). */
export const nextChestPiece = (owned: string[]): WardrobePiece | undefined => WARDROBE.find((p) => !p.start && !owned.includes(p.id));
