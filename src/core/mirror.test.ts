import { describe, expect, it } from 'vitest';
import { wearPiece } from './wardrobe';
import {
  MIRROR_ACTIONS,
  actionsForStage,
  canUndoStep,
  completeStep,
  confirmGoal,
  createInitialState,
  endDay,
  fillFeeling,
  markStepDone,
  maxStage,
  mirrorChecked,
  mirrorKey,
  planMirrorDay,
  rollover,
  setStepData,
  stageFor,
  startStep,
  undoStep,
  type GameState,
  type MirrorAction,
} from './index';

const A = (id: string, stage: number, mode: 'stays' | 'stage', order = 1, feelings: string[] = []): MirrorAction => ({ id, text: `do ${id} {feeling}`, stage, mode, feelings, order });
const LIST: MirrorAction[] = [
  A('s1a', 1, 'stays'),
  A('s1b', 1, 'stage', 2),
  A('s2a', 2, 'stage'),
  A('s2b', 2, 'stays', 2),
  A('s3a', 3, 'stage'),
  A('s1calm', 1, 'stage', 3, ['overwhelm']),
];
const day1 = () => planMirrorDay(createInitialState('2026-12-03'), LIST);
const checkAll = (s: GameState) => {
  let x = wearPiece(startStep(s, 'transformation'), 'top', 'w-top-tee'); // outfit first, then the checklist
  for (const id of x.day.mirror.actionIds) x = setStepData(x, 'transformation', mirrorKey(id), true);
  return x;
};
const nextDay = (s: GameState, date: string) => rollover(s, date, false, LIST);

describe('mirror stages', () => {
  it('stage is finished days + 1, capped at the last stage', () => {
    expect(maxStage(LIST)).toBe(3);
    expect([0, 1, 2, 3, 9].map((n) => stageFor(n, LIST))).toEqual([1, 2, 3, 3, 3]);
  });
  it('"stays" actions carry forward, "stage" actions swap out, tagged actions need that problem', () => {
    expect(actionsForStage(LIST, 1, '').map((a) => a.id)).toEqual(['s1a', 's1b']);
    expect(actionsForStage(LIST, 1, 'Overwhelm').map((a) => a.id)).toEqual(['s1a', 's1b', 's1calm']);
    expect(actionsForStage(LIST, 2, '').map((a) => a.id)).toEqual(['s1a', 's2a', 's2b']);
    expect(actionsForStage(LIST, 3, '').map((a) => a.id)).toEqual(['s1a', 's2b', 's3a']);
  });
  it('{feeling} fills with the goal feeling, lower case, or "good" before one is picked', () => {
    expect(fillFeeling('feel {feeling} today', 'Calm')).toBe('feel calm today');
    expect(fillFeeling('feel {feeling}', '')).toBe('feel good');
  });
  it('the bundled Notion list has 5 stages with actions', () => {
    expect(maxStage()).toBe(5);
    for (let st = 1; st <= 5; st++) expect(MIRROR_ACTIONS.filter((a) => a.stage === st).length).toBeGreaterThanOrEqual(3);
  });
});

describe('mirror progression (completed days, not calendar days)', () => {
  it('day 1 shows stage 1 and the target is the number of actions', () => {
    const s = day1();
    expect(s.day.mirror.stage).toBe(1);
    expect(s.day.mirror.actionIds).toEqual(['s1a', 's1b']);
    expect(s.mirror.completedDays).toBe(0);
  });
  it('a day with everything checked counts once and the next day shows stage 2', () => {
    let s = checkAll(day1());
    expect(mirrorChecked(s)).toBe(2);
    s = completeStep(s, 'transformation');
    expect(s.mirror.completedDays).toBe(1);
    expect(s.day.mirror.counted).toBe(true);
    s = nextDay(s, '2026-12-04');
    expect(s.day.mirror.stage).toBe(2);
    expect(s.day.mirror.actionIds).toEqual(['s1a', 's2a', 's2b']);
    expect(s.day.mirror.counted).toBe(false);
  });
  it('an incomplete day repeats the same stage tomorrow, even after several days', () => {
    let s = startStep(day1(), 'transformation');
    s = setStepData(s, 'transformation', mirrorKey('s1a'), true); // only one of two
    expect(completeStep(s, 'transformation').day.steps.transformation.status).toBe('started');
    s = nextDay(s, '2026-12-04');
    expect(s.mirror.completedDays).toBe(0);
    expect(s.day.mirror.stage).toBe(1);
    s = nextDay(s, '2026-12-05');
    expect(s.day.mirror.stage).toBe(1);
    // finish it on day 3, then stage 2 on day 4
    s = completeStep(checkAll(s), 'transformation');
    s = nextDay(s, '2026-12-06');
    expect(s.day.mirror.stage).toBe(2);
  });
  it('skipping calendar days does not advance anything', () => {
    const s = nextDay(nextDay(day1(), '2026-12-10'), '2026-12-20');
    expect(s.day.mirror.stage).toBe(1);
  });
  it('Mark as done counts as every action done and the day counts', () => {
    const s = markStepDone(day1(), 'transformation');
    expect(s.day.steps.transformation.status).toBe('done');
    expect(mirrorChecked(s)).toBe(2);
    expect(s.mirror.completedDays).toBe(1);
  });
  it('it never counts the same day twice, and it stops at the last stage', () => {
    let s = day1();
    s = markStepDone(s, 'transformation');
    expect(markStepDone(s, 'transformation').mirror.completedDays).toBe(1);
    for (let d = 1; d <= 8; d++) s = markStepDone(nextDay(s, `2026-12-${String(10 + d).padStart(2, '0')}`), 'transformation');
    s = nextDay(s, '2026-12-30');
    expect(s.day.mirror.stage).toBe(3);
  });
  it('Undo takes the day back off the count, the same stage stays for tomorrow, and redo counts once', () => {
    let s = markStepDone(day1(), 'transformation');
    expect(canUndoStep(s, 'transformation')).toBe(true);
    s = undoStep(s, 'transformation');
    expect(s.mirror.completedDays).toBe(0);
    expect(s.day.mirror.counted).toBe(false);
    expect(s.day.steps.transformation.status).toBe('idle');
    expect(nextDay(s, '2026-12-04').day.mirror.stage).toBe(1);
    s = markStepDone(s, 'transformation');
    expect(s.mirror.completedDays).toBe(1);
  });
  it('Undo is not possible after the day is closed, so the count cannot go wrong later', () => {
    const s = endDay(markStepDone(day1(), 'transformation'));
    expect(canUndoStep(s, 'transformation')).toBe(false);
    expect(undoStep(s, 'transformation').mirror.completedDays).toBe(1);
  });
  it('picking a goal mid-day refreshes tagged actions, but a finished day is left alone', () => {
    let s = day1();
    s = planMirrorDay(confirmGoal(s, 'overwhelm'), LIST);
    expect(s.day.mirror.actionIds).toContain('s1calm');
    const done = markStepDone(s, 'transformation');
    expect(planMirrorDay(confirmGoal(done, 'blocks'), LIST).day.mirror.actionIds).toEqual(done.day.mirror.actionIds);
  });
});
