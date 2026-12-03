// Mirror step progression. The checklist comes from the Notion database "Stardust Quest - Mirror Actions"
// (synced into src/data/mirrorActions.json). A "stage" is NOT a calendar day: it moves up only after a day where
// every action on the checklist was checked. UI-free; no clock.
import data from '../data/mirrorActions.json';

export interface MirrorAction {
  id: string;
  text: string;
  stage: number;
  /** 'stays' = keeps showing on every later stage; 'stage' = only on its own stage */
  mode: 'stays' | 'stage';
  /** lower-case problem titles this action is only for; empty = everyone */
  feelings: string[];
  order: number;
}

export const MIRROR_ACTIONS: MirrorAction[] = (data as { actions: MirrorAction[] }).actions;

export const maxStage = (actions: MirrorAction[] = MIRROR_ACTIONS): number => actions.reduce((m, a) => Math.max(m, a.stage), 1);

/** Stage for the next day: one more than the number of finished days, capped at the last stage. */
export const stageFor = (completedDays: number, actions: MirrorAction[] = MIRROR_ACTIONS): number =>
  Math.min(Math.max(0, Math.floor(completedDays)) + 1, maxStage(actions));

/**
 * Actions for a stage: everything 'stays' from this stage or earlier, plus 'stage' actions of exactly this stage.
 * Actions tagged with a problem title only show to people who picked that problem.
 */
export function actionsForStage(actions: MirrorAction[], stage: number, problemTitle: string): MirrorAction[] {
  const mine = problemTitle.trim().toLowerCase();
  return actions
    .filter((a) => (a.mode === 'stays' ? a.stage <= stage : a.stage === stage))
    .filter((a) => a.feelings.length === 0 || (mine !== '' && a.feelings.includes(mine)))
    .sort((a, b) => a.stage - b.stage || a.order - b.order);
}

/** Fill {feeling} with the goal feeling (lower case). Falls back to "good" before one is picked. */
export const fillFeeling = (text: string, feeling: string): string => text.replace(/\{feeling\}/gi, feeling.trim() ? feeling.trim().toLowerCase() : 'good');

export const mirrorKey = (actionId: string) => `a:${actionId}`;
