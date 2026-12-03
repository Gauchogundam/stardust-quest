// Pure reminder-selection logic. Used by the edge function and by the unit tests. No imports.

export interface ReminderRow {
  card_id: string;
  title: string;
  bell_on: boolean;
  done: boolean;
  position: number;
  for_date: string; // 'YYYY-MM-DD' in the device's local time zone
}

export interface LocalTime {
  hour: number;
  minute: number;
  date: string; // 'YYYY-MM-DD'
}

/** Local hour and date for an instant in an IANA time zone. Falls back to UTC for a bad zone. */
export function localTime(at: Date, tz: string): LocalTime {
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  } catch {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  }
  const p: Record<string, string> = {};
  for (const x of fmt.formatToParts(at)) p[x.type] = x.value;
  return { hour: Number(p.hour) % 24, minute: Number(p.minute), date: `${p.year}-${p.month}-${p.day}` };
}

/** Quiet window [start, end) in local hours; wraps midnight (22 -> 8). start === end means no quiet hours. */
export function inQuietHours(hour: number, start: number, end: number): boolean {
  if (start === end) return false;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

/**
 * The one card to remind about: the first card (in today's order) that is not done and has its bell on,
 * looking only AFTER the furthest card already done today. Skipped earlier cards are not reminded.
 * Rows synced on an earlier day count as not done (a new day resets everything); only the permanent
 * cards carry over, "tool:" extras from an older day are dropped.
 */
export function currentReminder(rows: ReminderRow[], local: LocalTime): ReminderRow | null {
  const live = rows
    .filter((r) => r.for_date === local.date || !r.card_id.startsWith('tool:'))
    .sort((a, b) => a.position - b.position);
  let lastDone = -1;
  live.forEach((r, i) => {
    if (r.for_date === local.date && r.done) lastDone = i;
  });
  for (let i = lastDone + 1; i < live.length; i++) {
    if (live[i].bell_on) return live[i];
  }
  return null;
}

export interface Notice {
  title: string;
  body: string;
  card_id: string;
}

export const MORNING_TITLE = 'Good morning';
export const MORNING_BODY = "Whenever you're ready, find a quiet comfortable place to sit. You'll need five minutes.";
/** The morning push may go out up to this long after the day-start time (covers a late cron tick), never later. */
export const MORNING_WINDOW_MIN = 60;
/** The cron ticks every 5 minutes; the hourly nudge only goes out on the hour (first 5 minutes). */
export const HOURLY_SLOT_MIN = 5;
/** Minutes after finishing a card before the one-shot follow-up for the next current card. */
export const FOLLOW_UP_MIN = 5;

/** 'HH:MM' or 'HH:MM:SS' -> minutes since midnight, or null. */
export function toMinutes(t: string | null | undefined): number | null {
  const m = typeof t === 'string' ? t.match(/^([01]\d|2[0-3]):([0-5]\d)/) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export interface PushOpts {
  tz: string;
  quietStart: number;
  quietEnd: number;
  enabled: boolean;
  dayStart?: string | null;
  dayEnd?: string | null;
  /** local date the morning push was last sent */
  lastMorning?: string | null;
  /** local 'YYYY-MM-DDTHH' of the last hourly push */
  lastHourly?: string | null;
  /** when the most recent card was completed (ISO). null = nothing pending */
  lastCompletedAt?: string | null;
  /** true = the 5-minute follow-up for lastCompletedAt was already sent, or there is nothing to send */
  followUpSent?: boolean;
}

export type Plan =
  | { kind: 'morning'; notice: Notice; claim: { last_morning: string } }
  | { kind: 'followup'; notice: Notice; claim: { follow_up_sent: true } }
  | { kind: 'hourly'; notice: Notice; claim: { last_hourly: string } };

/** Open for a 5-minute follow-up: from the day-start minute until day end, and not in quiet hours. */
function inFollowUpHours(now: number, hour: number, start: number | null, end: number | null, quietStart: number, quietEnd: number): boolean {
  if (start !== null && now < start) return false;
  if (end !== null && now >= end) return false;
  if (inQuietHours(hour, quietStart, quietEnd)) return false;
  return true;
}

/** Open for the on-the-hour reminder: after the day-start hour (that hour belongs to the morning message). */
function inHourlyHours(now: number, hour: number, start: number | null, end: number | null, quietStart: number, quietEnd: number): boolean {
  if (start !== null && hour * 60 <= start) return false;
  if (end !== null && now >= end) return false;
  if (inQuietHours(hour, quietStart, quietEnd)) return false;
  return true;
}

function cardNotice(cur: ReminderRow): Notice {
  return { title: 'Stardust Quest', body: `Time for: ${cur.title}`, card_id: cur.card_id };
}

/**
 * What (if anything) to send to one device at this moment. At most one plan per call.
 * Morning: once per local day, from the day-start time until MORNING_WINDOW_MIN later.
 * Follow-up: one push, 5 minutes after a card was finished, naming the current (next) card if it is still not done.
 *            While that 5-minute wait is pending, the hourly reminder is held back.
 * Hourly: on the hour (first HOURLY_SLOT_MIN minutes), after the follow-up has gone out (or none is pending),
 *         strictly after the day start, before the day end, outside quiet hours, once per hour, current card only.
 */
export function planPush(rows: ReminderRow[], at: Date, o: PushOpts): Plan | null {
  if (!o.enabled) return null;
  const local = localTime(at, o.tz);
  const now = local.hour * 60 + local.minute;
  const start = toMinutes(o.dayStart);
  const end = toMinutes(o.dayEnd);
  const cur = currentReminder(rows, local);

  if (start !== null && now >= start && now < start + MORNING_WINDOW_MIN && o.lastMorning !== local.date) {
    return { kind: 'morning', notice: { title: MORNING_TITLE, body: MORNING_BODY, card_id: 'morning' }, claim: { last_morning: local.date } };
  }

  const pendingFollowUp = o.followUpSent === false && !!o.lastCompletedAt;
  if (pendingFollowUp) {
    const completed = new Date(o.lastCompletedAt!);
    const due = completed.getTime() + FOLLOW_UP_MIN * 60_000;
    const sameDay = !Number.isNaN(completed.getTime()) && localTime(completed, o.tz).date === local.date;
    if (sameDay && at.getTime() >= due) {
      if (inFollowUpHours(now, local.hour, start, end, o.quietStart, o.quietEnd) && cur) return { kind: 'followup', notice: cardNotice(cur), claim: { follow_up_sent: true } };
      return null; // due but quiet / after hours / no current card: don't also fire hourly this tick
    }
    if (sameDay && at.getTime() < due) return null; // wait for the 5-minute nudge; don't send the hourly yet
  }

  if (local.minute >= HOURLY_SLOT_MIN) return null;
  if (!inHourlyHours(now, local.hour, start, end, o.quietStart, o.quietEnd)) return null;
  const key = `${local.date}T${String(local.hour).padStart(2, '0')}`;
  if (o.lastHourly === key) return null;
  if (!cur) return null;
  return { kind: 'hourly', notice: cardNotice(cur), claim: { last_hourly: key } };
}

/** Back-compat helper for the hourly path only (no day start/end, no once-per-hour memory). */
export function buildNotice(rows: ReminderRow[], at: Date, opts: { tz: string; quietStart: number; quietEnd: number; enabled: boolean }): Notice | null {
  const p = planPush(rows, at, { ...opts, dayStart: null, dayEnd: null });
  return p && p.kind === 'hourly' ? p.notice : null;
}
