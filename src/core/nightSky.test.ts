import { describe, expect, it } from 'vitest';
import { FALLING_STAR, NIGHT_STARS, NIGHT_TONE, STAR_MEMORY_LINE, createInitialState, endDay, feedbackBetween, markStepDone } from '.';
import { labels } from '../skins/magic/labels';

describe('end-of-day night ritual', () => {
  it("uses the exact bedtime line in the data and on the End of day labels", () => {
    expect(STAR_MEMORY_LINE).toBe('Pick a star memory and hold that thought while you fall asleep.');
    expect(labels.eodStarMemory).toBe(STAR_MEMORY_LINE);
  });

  it('has a calm, fixed starfield and one falling star (no random layout)', () => {
    expect(NIGHT_STARS.length).toBeGreaterThanOrEqual(24);
    for (const s of NIGHT_STARS) {
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThanOrEqual(100);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeLessThanOrEqual(100);
      expect(s.r).toBeGreaterThan(0);
      expect(s.duration).toBeGreaterThan(2);
    }
    expect(new Set(NIGHT_STARS.map((s) => `${s.x},${s.y}`)).size).toBe(NIGHT_STARS.length);
    expect(FALLING_STAR.y2).toBeGreaterThan(FALLING_STAR.y1);
    expect(FALLING_STAR.x2).toBeLessThan(FALLING_STAR.x1);
  });

  it('the optional tone is softer and lower than the step chime, with no buzz', () => {
    expect(NIGHT_TONE.gain).toBeLessThan(0.1);
    expect(NIGHT_TONE.notes.length).toBe(2);
    for (const n of NIGHT_TONE.notes) {
      expect(n.f).toBeLessThan(500);
      expect(n.len).toBeGreaterThanOrEqual(1.5);
    }
  });

  it('ending the day does not fire a step, letter, or chest chime', () => {
    let s = markStepDone(createInitialState('2026-12-03'), 'elixir');
    const ended = endDay(s);
    expect(ended.day.ended).toBe(true);
    expect(feedbackBetween(s, ended)).toEqual([]);
  });
});
