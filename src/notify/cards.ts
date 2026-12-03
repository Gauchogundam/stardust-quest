import { STEP_IDS, dayTools, type GameState } from '../core';
import type { Skin } from '../skins';

export interface CardInfo {
  id: string;
  title: string;
  done: boolean;
  position: number;
  /** ISO time the card was finished today, if known */
  completedAt: string | null;
}

/** Today's cards in on-screen order: the 7 M's, with extra Spell tools right after the Spell card. */
export function todaysCards(s: GameState, skin: Skin): CardInfo[] {
  const out: Omit<CardInfo, 'position'>[] = [];
  const stamp = (id: string) => s.day.completedAt?.[id] ?? null;
  for (const id of STEP_IDS) {
    out.push({ id, title: skin.steps[id].name, done: s.day.steps[id].status === 'done', completedAt: stamp(id) });
    if (id === 'spell') {
      for (const t of dayTools(s)) out.push({ id: `tool:${t}`, title: skin.tools[t].name, done: s.day.toolsDone.includes(t), completedAt: stamp(`tool:${t}`) });
    }
  }
  return out.map((c, position) => ({ ...c, position }));
}
