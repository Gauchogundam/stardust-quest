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
  it('lasts about 7 seconds with motion and about 3.5 seconds as a simple fade', () => {
    expect(SUNRISE_MS).toBe(7000);
    expect(SUNRISE_REDUCED_MS).toBe(3500);
    expect(SUNRISE_FADE_MS).toBeLessThan(SUNRISE_REDUCED_MS);
  });

  it('every phase is stretched 1.5x and the line holds on screen for at least 3 seconds before the fade', () => {
    const css = readFileSync('src/ui/app.css', 'utf8');
    const block = css.slice(css.indexOf('/* ---------- morning sunrise scene'), css.indexOf('@keyframes sr-fade-in'));
    const anim = (sel: string) => {
      const m = block.match(new RegExp(sel.replace(/[.]/g, '\\.') + '\\s*\\{[^}]*animation:\\s*[\\w-]+\\s+([\\d.]+)s[^;]*?\\s([\\d.]+)s\\s+both'));
      return m ? { len: Number(m[1]) * 1000, delay: Number(m[2]) * 1000 } : null;
    };
    const line = anim('.sr-line')!;
    expect(line).toEqual({ len: 1650, delay: 1650 });
    expect(anim('.sr-night')).toEqual({ len: 3300, delay: 300 });
    expect(anim('.sr-day')).toEqual({ len: 2700, delay: 2700 });
    // the last phase finishes before the fade starts
    for (const sel of ['.sr-night', '.sr-day', '.sr-warm', '.sr-glow', '.sr-line']) {
      const a = anim(sel)!;
      expect(a.len + a.delay).toBeLessThanOrEqual(SUNRISE_MS - SUNRISE_FADE_MS);
    }
    expect(SUNRISE_MS - SUNRISE_FADE_MS - (line.len + line.delay)).toBeGreaterThanOrEqual(3000);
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
