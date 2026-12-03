import { describe, expect, it } from 'vitest';
import { buildNotice, currentReminder, inQuietHours, localTime, type ReminderRow } from '../../supabase/functions/_shared/select';

const D = '2026-12-02';
const mk = (id: string, pos: number, o: Partial<ReminderRow> = {}): ReminderRow => ({ card_id: id, title: id.toUpperCase(), bell_on: true, done: false, position: pos, for_date: D, ...o });
const local = { hour: 12, date: D };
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
    expect(localTime(noon, 'America/Regina')).toEqual({ hour: 12, date: D });
    expect(localTime(new Date('2026-12-03T03:00:00Z'), 'America/Regina')).toEqual({ hour: 21, date: D });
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
