import { describe, expect, it } from 'vitest';
import { FOLLOW_UP_MIN, MORNING_BODY, MORNING_TITLE, buildNotice, currentReminder, inQuietHours, localTime, planPush, toMinutes, type ReminderRow } from '../../supabase/functions/_shared/select';

const D = '2026-12-02';
const mk = (id: string, pos: number, o: Partial<ReminderRow> = {}): ReminderRow => ({ card_id: id, title: id.toUpperCase(), bell_on: true, done: false, position: pos, for_date: D, ...o });
const local = { hour: 12, minute: 0, date: D };
const opts = { tz: 'America/Regina', quietStart: 22, quietEnd: 8, enabled: true };
// 18:00 UTC = 12:00 in Regina (UTC-6)
const noon = new Date('2026-12-02T18:00:00Z');

describe('quiet hours', () => {
  it('wraps midnight', () => {
    expect(inQuietHours(22, 22, 8)).toBe(true);
    expect(inQuietHours(3, 22, 8)).toBe(true);
    expect(inQuietHours(8, 22, 8)).toBe(false);
    expect(inQuietHours(21, 22, 8)).toBe(false);
  });
  it('handles same-day windows and none', () => {
    expect(inQuietHours(13, 12, 14)).toBe(true);
    expect(inQuietHours(14, 12, 14)).toBe(false);
    expect(inQuietHours(5, 6, 6)).toBe(false);
  });
  it('uses the device time zone', () => {
    expect(localTime(noon, 'America/Regina')).toEqual({ hour: 12, minute: 0, date: D });
    expect(localTime(new Date('2026-12-03T03:00:00Z'), 'America/Regina')).toEqual({ hour: 21, minute: 0, date: D });
    expect(localTime(noon, 'Not/AZone').hour).toBe(18);
  });
});

describe('current card', () => {
  const cards = [mk('meditate', 0), mk('momentum', 1), mk('elixir', 2), mk('movement', 3)];
  it('is the first undone card', () => expect(currentReminder(cards, local)?.card_id).toBe('meditate'));
  it('skips bell-off cards', () => {
    const r = [mk('meditate', 0, { bell_on: false }), ...cards.slice(1)];
    expect(currentReminder(r, local)?.card_id).toBe('momentum');
  });
  it('moves on after a done card; skipped earlier cards are forgotten', () => {
    const r = [mk('meditate', 0), mk('momentum', 1, { done: true }), mk('elixir', 2), mk('movement', 3)];
    expect(currentReminder(r, local)?.card_id).toBe('elixir');
  });
  it('uses highest done card, not the first', () => {
    const r = [mk('a', 0), mk('b', 1, { done: true }), mk('c', 2), mk('d', 3, { done: true }), mk('e', 4)];
    expect(currentReminder(r, local)?.card_id).toBe('e');
  });
  it('none after the last done card', () => {
    const r = [mk('a', 0), mk('b', 1, { done: true })];
    expect(currentReminder(r, local)).toBeNull();
  });
  it('none when remaining cards have bells off', () => {
    const r = [mk('a', 0, { done: true }), mk('b', 1, { bell_on: false })];
    expect(currentReminder(r, local)).toBeNull();
  });
  it('a done card with its bell off still counts as done', () => {
    const r = [mk('a', 0), mk('b', 1, { done: true, bell_on: false }), mk('c', 2)];
    expect(currentReminder(r, local)?.card_id).toBe('c');
  });
  it('orders by position, not input order', () => {
    expect(currentReminder([mk('b', 1), mk('a', 0)], local)?.card_id).toBe('a');
  });
  it('a new day resets: yesterday done flags ignored, old extras dropped', () => {
    const r = [mk('meditate', 0, { done: true, for_date: '2026-12-01' }), mk('tool:x', 1, { for_date: '2026-12-01' }), mk('elixir', 2, { for_date: '2026-12-01' })];
    expect(currentReminder(r, local)?.card_id).toBe('meditate');
  });
  it('todays extras count', () => {
    const r = [mk('spell', 0, { done: true }), mk('tool:x', 1)];
    expect(currentReminder(r, local)?.card_id).toBe('tool:x');
  });
});

describe('notice', () => {
  const cards = [mk('meditate', 0), mk('momentum', 1)];
  it('names only the one current card', () => {
    expect(buildNotice(cards, noon, opts)).toEqual({ title: 'Stardust Quest', body: 'Time for: MEDITATE', card_id: 'meditate' });
  });
  it('stays quiet at night in the device zone', () => {
    expect(buildNotice(cards, new Date('2026-12-03T05:00:00Z'), opts)).toBeNull(); // 23:00 Regina
  });
  it('master off sends nothing', () => expect(buildNotice(cards, noon, { ...opts, enabled: false })).toBeNull());
});

describe('morning message and day start (round 3)', () => {
  const cards = [mk('meditate', 0), mk('momentum', 1)];
  // Regina is UTC-6: 08:00 local = 14:00Z
  const at = (hhmm: string) => new Date(Date.UTC(2026, 11, 2, Number(hhmm.slice(0, 2)) + 6, Number(hhmm.slice(3))));
  const o = { ...opts, dayStart: '08:00', dayEnd: '22:00', lastMorning: null, lastHourly: null };

  it('sends exactly the agreed words at the day-start time', () => {
    const p = planPush(cards, at('08:00'), o);
    expect(p?.kind).toBe('morning');
    expect(p?.notice.title).toBe('Good morning');
    expect(p?.notice.body).toBe("Whenever you're ready, find a quiet comfortable place to sit. You'll need five minutes.");
    expect(MORNING_TITLE).toBe('Good morning');
    expect(MORNING_BODY).toContain('five minutes');
    expect(p?.claim).toEqual({ last_morning: D });
  });
  it('fires once per day: not again once claimed, but again tomorrow', () => {
    expect(planPush(cards, at('08:00'), { ...o, lastMorning: D })?.kind).not.toBe('morning');
    expect(planPush(cards, at('08:15'), { ...o, lastMorning: D })).toBeNull();
    expect(planPush(cards, new Date('2026-12-03T14:00:00Z'), { ...o, lastMorning: D })?.kind).toBe('morning');
  });
  it('not before the day start; a late cron tick still delivers within the hour; not after', () => {
    expect(planPush(cards, at('07:45'), o)).toBeNull();
    expect(planPush(cards, at('08:30'), { ...o, dayStart: '08:30' })?.kind).toBe('morning');
    expect(planPush(cards, at('08:45'), { ...o, dayStart: '08:30' })?.kind).toBe('morning');
    expect(planPush(cards, at('09:45'), { ...o, dayStart: '08:30' })).toBeNull();
  });
  it('day start inside the old quiet hours still gets its morning message', () => {
    expect(planPush(cards, at('06:00'), { ...o, dayStart: '06:00', quietStart: 22, quietEnd: 8 })?.kind).toBe('morning');
  });
  it('no day start set means no morning message', () => {
    expect(planPush(cards, at('08:00'), { ...o, dayStart: null })?.kind).toBe('hourly'); // only the plain hourly reminder
  });
  it('hourly reminders start AFTER the day start, never at it', () => {
    const late = { ...o, dayStart: '10:00', quietStart: 22, quietEnd: 8, lastMorning: D };
    expect(planPush(cards, at('09:00'), late)).toBeNull(); // before day start
    expect(planPush(cards, at('10:00'), late)).toBeNull(); // the start itself belongs to the morning message
    expect(planPush(cards, at('11:00'), late)?.notice.body).toBe('Time for: MEDITATE');
  });
  it('no hourly nudge right after the morning message, even on an off-grid tick', () => {
    expect(planPush(cards, at('08:05'), { ...o, lastMorning: D })).toBeNull();
    expect(planPush(cards, at('08:10'), { ...o, dayStart: '08:30', lastMorning: null })).toBeNull();
    expect(planPush(cards, at('09:00'), { ...o, dayStart: '08:30', lastMorning: D })?.kind).toBe('hourly');
  });
  it('hourly stops at the day end', () => {
    expect(planPush(cards, at('21:00'), { ...o, lastMorning: D })?.kind).toBe('hourly');
    expect(planPush(cards, at('22:00'), { ...o, lastMorning: D })).toBeNull();
    expect(planPush(cards, at('20:00'), { ...o, dayEnd: '20:00', lastMorning: D })).toBeNull();
  });
  it('hourly goes out once per hour and only on the hour (cron ticks every 5 minutes)', () => {
    const base = { ...o, lastMorning: D };
    expect(planPush(cards, at('12:00'), base)?.claim).toEqual({ last_hourly: `${D}T12` });
    expect(planPush(cards, at('12:00'), { ...base, lastHourly: `${D}T12` })).toBeNull();
    expect(planPush(cards, at('12:05'), base)).toBeNull();
    expect(planPush(cards, at('12:15'), base)).toBeNull();
    expect(planPush(cards, at('12:30'), base)).toBeNull();
    expect(planPush(cards, at('13:00'), { ...base, lastHourly: `${D}T12` })?.kind).toBe('hourly');
  });
  it('a done card stops its reminder: the next undone card is named, nothing when all are done', () => {
    const base = { ...o, lastMorning: D };
    const doneFirst = [mk('meditate', 0, { done: true }), mk('momentum', 1)];
    expect(planPush(doneFirst, at('12:00'), base)?.notice.body).toBe('Time for: MOMENTUM');
    expect(planPush([mk('meditate', 0, { done: true }), mk('momentum', 1, { done: true })], at('12:00'), base)).toBeNull();
  });
  it('master switch off sends neither', () => {
    expect(planPush(cards, at('08:00'), { ...o, enabled: false })).toBeNull();
  });
  it('toMinutes reads HH:MM and HH:MM:SS (the database returns seconds)', () => {
    expect(toMinutes('08:30:00')).toBe(510);
    expect(toMinutes('08:30')).toBe(510);
    expect(toMinutes(null)).toBeNull();
    expect(toMinutes('25:00')).toBeNull();
  });
  it('old hourly helper still works', () => expect(buildNotice(cards, noon, opts)?.card_id).toBe('meditate'));
});

describe('5-minute follow-up after a finished card', () => {
  const after = [mk('meditate', 0, { done: true }), mk('momentum', 1)];
  const at = (hhmm: string) => new Date(Date.UTC(2026, 11, 2, Number(hhmm.slice(0, 2)) + 6, Number(hhmm.slice(3))));
  const o = { ...opts, dayStart: '08:00', dayEnd: '22:00', lastMorning: D, lastHourly: null as string | null, lastCompletedAt: '2026-12-02T16:02:00.000Z', followUpSent: false };
  // 10:02 Regina = 16:02Z

  it('is one Time for: the current card, about 5 minutes after the previous card was finished', () => {
    expect(FOLLOW_UP_MIN).toBe(5);
    expect(planPush(after, at('10:02'), o)).toBeNull();
    expect(planPush(after, at('10:06'), o)).toBeNull();
    const p = planPush(after, at('10:07'), o);
    expect(p?.kind).toBe('followup');
    expect(p?.notice).toEqual({ title: 'Stardust Quest', body: 'Time for: MOMENTUM', card_id: 'momentum' });
    expect(p?.claim).toEqual({ follow_up_sent: true });
  });
  it('sends the follow-up only once, then the regular hourly reminder at 11:00', () => {
    expect(planPush(after, at('10:07'), { ...o, followUpSent: true })).toBeNull();
    const hourly = planPush(after, at('11:00'), { ...o, followUpSent: true });
    expect(hourly?.kind).toBe('hourly');
    expect(hourly?.notice.body).toBe('Time for: MOMENTUM');
    expect(planPush(after, at('11:00'), { ...o, followUpSent: true, lastHourly: `${D}T11` })).toBeNull();
  });
  it('holds the hourly reminder until after the 5-minute nudge (complete at 10:56)', () => {
    const late = { ...o, lastCompletedAt: '2026-12-02T16:56:00.000Z' };
    expect(planPush(after, at('11:00'), late)).toBeNull();
    expect(planPush(after, at('11:01'), late)?.kind).toBe('followup');
    expect(planPush(after, at('12:00'), { ...late, followUpSent: true })?.kind).toBe('hourly');
  });
  it('undo cancels a pending nudge (followUpSent true, lastCompletedAt cleared)', () => {
    const cancelled = { ...o, lastCompletedAt: null, followUpSent: true };
    expect(planPush(after, at('10:07'), cancelled)).toBeNull();
    // current card after a full undo of Meditate would be Meditate; still no follow-up
    expect(planPush([mk('meditate', 0), mk('momentum', 1)], at('10:07'), cancelled)).toBeNull();
  });
  it('does not follow up when the next card is already done, or its bell is off (then names the one after)', () => {
    expect(planPush([mk('meditate', 0, { done: true }), mk('momentum', 1, { done: true })], at('10:07'), o)).toBeNull();
    expect(planPush([mk('meditate', 0, { done: true }), mk('momentum', 1, { bell_on: false }), mk('elixir', 2)], at('10:07'), o)?.notice.body).toBe('Time for: ELIXIR');
  });
  it('respects day end, quiet hours, and the master switch, and never stacks with the morning message', () => {
    expect(planPush(after, at('10:07'), { ...o, enabled: false })).toBeNull();
    expect(planPush(after, at('22:07'), { ...o, lastCompletedAt: at('22:02').toISOString() })).toBeNull();
    const morningTick = planPush([mk('meditate', 0)], at('08:00'), { ...opts, dayStart: '08:00', dayEnd: '22:00', lastMorning: null, lastCompletedAt: '2026-12-02T13:55:00.000Z', followUpSent: false });
    expect(morningTick?.kind).toBe('morning');
  });
});
