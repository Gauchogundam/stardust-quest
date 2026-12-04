// Feedback moments (chime + buzz + sparkles). Pure: compares two game states and says what just happened.
// The UI (src/ui/feedback.ts) turns these into sound with Web Audio, navigator.vibrate and sparkles.
import { STEP_IDS, type GameState } from './types';

export type FeedbackKind = 'step' | 'letter' | 'chest';

/** One synthesized note: frequency in Hz, start offset and length in seconds. */
export interface Note { f: number; at: number; len: number }

/**
 * The sounds, written as notes so they are made live with Web Audio (no recordings, no AI audio).
 * step = quick rising bell arpeggio, letter = soft two-note "ding-dong", chest = longer sparkly run.
 */
export const FEEDBACK: Record<FeedbackKind, { notes: Note[]; vibrate: number[] }> = {
  step: {
    notes: [
      { f: 1046.5, at: 0, len: 0.5 }, // C6
      { f: 1318.5, at: 0.08, len: 0.5 }, // E6
      { f: 1568.0, at: 0.16, len: 0.7 }, // G6
    ],
    vibrate: [30],
  },
  letter: {
    notes: [
      { f: 880.0, at: 0, len: 0.6 }, // A5
      { f: 1174.7, at: 0.18, len: 0.8 }, // D6
    ],
    vibrate: [20, 50, 20],
  },
  chest: {
    notes: [
      { f: 784.0, at: 0, len: 0.4 }, // G5
      { f: 1046.5, at: 0.09, len: 0.4 }, // C6
      { f: 1318.5, at: 0.18, len: 0.4 }, // E6
      { f: 1568.0, at: 0.27, len: 0.5 }, // G6
      { f: 2093.0, at: 0.38, len: 1.0 }, // C7
    ],
    vibrate: [40, 60, 40, 60, 90],
  },
};

/** What just happened between two states: steps or tools finished, letters (envelopes) or chests opened. */
export function feedbackBetween(prev: GameState, next: GameState): FeedbackKind[] {
  const out: FeedbackKind[] = [];
  const opened = (list: { id: string; opened: boolean }[], before: { id: string; opened: boolean }[]) =>
    list.some((x) => x.opened && before.some((b) => b.id === x.id && !b.opened));
  if (opened(next.chests, prev.chests)) out.push('chest');
  if (opened(next.envelopes, prev.envelopes)) out.push('letter');
  if (prev.day.dayKey === next.day.dayKey) {
    const stepNew = STEP_IDS.some((id) => next.day.steps[id].status === 'done' && prev.day.steps[id].status !== 'done');
    const toolNew = next.day.toolsDone.some((t) => !prev.day.toolsDone.includes(t));
    const questNew = next.day.visit?.sideQuest === 'done' && prev.day.visit?.sideQuest !== 'done';
    if (stepNew || toolNew || questNew) out.push('step');
  }
  return out;
}
