import { describe, expect, it } from 'vitest';
import { FEEDBACK, createInitialState, completeTool, dayTools, endDay, markStepDone, openChest, openEnvelope, rollover, feedbackBetween, undoStep, defaultSettings } from '.';

const D = '2026-12-03';

describe('feedback moments', () => {
  it('a finished step is a step moment; undo is not', () => {
    const a = createInitialState(D);
    const b = markStepDone(a, 'elixir');
    expect(feedbackBetween(a, b)).toEqual(['step']);
    expect(feedbackBetween(b, undoStep(b, 'elixir'))).toEqual([]);
    expect(feedbackBetween(b, b)).toEqual([]);
  });
  it('a finished tool also counts', () => {
    const a = createInitialState(D);
    const tid = dayTools(a)[0];
    expect(feedbackBetween(a, completeTool(a, tid))).toEqual(['step']);
  });
  it('opening a letter and a chest each get their own moment', () => {
    let s = createInitialState(D);
    for (const id of ['meditate', 'momentum', 'elixir', 'movement', 'transformation', 'spell', 'starjar'] as const) s = markStepDone(s, id);
    s = { ...s, levelJoules: 49 };
    s = endDay(s);
    const env = s.envelopes[0];
    const opened = openEnvelope(s, env.id, () => 0);
    expect(feedbackBetween(s, opened)).toEqual(['letter']);
    const chest = opened.chests[0];
    expect(chest).toBeTruthy();
    expect(feedbackBetween(opened, openChest(opened, chest.id))).toEqual(['chest']);
  });
  it('a new day is not a step moment', () => {
    const a = markStepDone(createInitialState(D), 'elixir');
    const b = rollover(a, '2026-12-04');
    expect(feedbackBetween(a, b)).not.toContain('step');
  });
  it('sounds are synthesized notes with short buzz patterns; mute is off by default', () => {
    for (const k of ['step', 'letter', 'chest'] as const) {
      expect(FEEDBACK[k].notes.length).toBeGreaterThan(0);
      expect(FEEDBACK[k].vibrate.every((n) => n > 0 && n <= 200)).toBe(true);
    }
    expect(defaultSettings.feedbackMuted).toBe(false);
  });
});
