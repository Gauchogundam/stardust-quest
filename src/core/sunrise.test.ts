import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  MORNING_TONE, NIGHT_TONE, SUNRISE_FADE_MS, SUNRISE_MS, SUNRISE_REDUCED_MS, FEEDBACK,
  afterSunrise, createInitialState, endDay, markStepDone, markSunrise, markVisitSeen, resetAll, rollover, sunriseDue,
} from '.';
import { labels, labelIsSample } from '../skins/magic/labels';

const D1 = '2026-12-06';
const D2 = '2026-12-07';

describe('morning sunrise scene', () => {
  it('lasts about 3 to 5 seconds with motion, shorter as a simple fade', () => {
    expect(SUNRISE_MS).toBeGreaterThanOrEqual(3000);
    expect(SUNRISE_MS).toBeLessThanOrEqual(5000);
    expect(SUNRISE_REDUCED_MS).toBeLessThan(SUNRISE_MS);
    expect(SUNRISE_FADE_MS).toBeLessThan(SUNRISE_REDUCED_MS);
  });

  it('plays once per local date: due on a save that never saw it, not after it is marked', () => {
    const s = createInitialState(D1);
    expect(sunriseDue(s, D1)).toBe(true);
    const seen = markSunrise(s, D1);
    expect(sunriseDue(seen, D1)).toBe(false);
    expect(markSunrise(seen, D1)).toBe(seen);
  });

  it("does not replay after End my day or the tester's new day on the same date", () => {
    let s = markSunrise(createInitialState(D1), D1);
    s = markStepDone(s, 'elixir');
    s = endDay(s);
    expect(sunriseDue(s, D1)).toBe(false);
    s = rollover(s, D1, true); // tester "Start a new day"
    expect(s.day.dayKey).toContain('~');
    expect(sunriseDue(s, D1)).toBe(false);
    s = rollover(s, D1, true);
    expect(sunriseDue(s, D1)).toBe(false);
  });

  it('is due again on the next real date', () => {
    let s = markSunrise(createInitialState(D1), D1);
    s = rollover(s, D2);
    expect(sunriseDue(s, D2)).toBe(true);
    expect(sunriseDue(markSunrise(s, D2), D2)).toBe(false);
  });

  it('survives a JSON round trip (a reload does not replay it)', () => {
    const s = markSunrise(createInitialState(D1), D1);
    const back = JSON.parse(JSON.stringify(s));
    expect(sunriseDue(back, D1)).toBe(false);
  });

  it('Reset all data starts with no sunrise recorded (the first-setup screen skips it in the app)', () => {
    expect(resetAll(D1).sunriseOn).toBeUndefined();
  });

  it('hands over to the morning visit only when the character is at the door and not read yet', () => {
    const s = createInitialState(D1);
    expect(afterSunrise(s, true)).toBe('visit');
    expect(afterSunrise(s, false)).toBe('today');
    expect(afterSunrise(markVisitSeen(s), true)).toBe('today');
  });

  it('the optional chime is soft and calm, softer than the step chime', () => {
    expect(MORNING_TONE.gain).toBeLessThanOrEqual(NIGHT_TONE.gain);
    expect(MORNING_TONE.notes.length).toBe(3);
    for (let i = 1; i < MORNING_TONE.notes.length; i++) expect(MORNING_TONE.notes[i].f).toBeGreaterThan(MORNING_TONE.notes[i - 1].f);
    expect(FEEDBACK).toBeTruthy();
  });

  it("uses a sample line from sampleCopy.json that Katja can replace", () => {
    const raw = JSON.parse(readFileSync('src/data/sampleCopy.json', 'utf8'));
    expect(raw.labels.morningLine).toEqual({ text: 'A new day. Your quests are waiting.', sample: true });
    expect(labels.morningLine).toBe(raw.labels.morningLine.text);
    expect(labelIsSample('morningLine')).toBe(true);
  });
});
