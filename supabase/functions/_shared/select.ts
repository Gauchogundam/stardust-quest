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
 * The Star Jar card is left out here: it only gets the one evening reminder (see starJarPlan).
 */
export function currentReminder(rows: ReminderRow[], local: LocalTime): ReminderRow | null {
  const live = rows
    .filter((r) => r.card_id !== STAR_JAR_CARD) // the Star Jar has its own evening reminder, never a daytime one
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

// ---------- Star Jar: one evening reminder instead of the daytime ones ----------

/** Local hour (in each user's own IANA zone) for the Star Jar reminder. Change this one number to move it. */
export const STAR_JAR_REMINDER_HOUR = 20;
export const STAR_JAR_CARD = 'starjar';
/** When the day ends (or quiet hours start) before or close to the reminder hour, remind this many minutes before the end instead. */
export const STAR_JAR_LEAD_MIN = 30;
/** A late cron tick can still deliver it up to this long after the reminder time, never later. */
export const STAR_JAR_WINDOW_MIN = 60;

export interface StarJarTimes {
  dayStart?: string | null;
  dayEnd?: string | null;
  quietStart: number;
  quietEnd: number;
}

/**
 * Minutes after local midnight when the Star Jar reminder goes out: STAR_JAR_REMINDER_HOUR, unless the user's
 * evening ends earlier. The evening end is the day end when set, otherwise the start of quiet hours. If that end
 * is on the same day and earlier than reminder time + STAR_JAR_LEAD_MIN, the reminder moves to STAR_JAR_LEAD_MIN
 * before the end (never before the day start). A day end after midnight does not move it.
 */
export function starJarMinutes(o: StarJarTimes): number {
  const target = STAR_JAR_REMINDER_HOUR * 60;
  const dayEnd = toMinutes(o.dayEnd);
  const end = dayEnd !== null ? dayEnd : o.quietStart !== o.quietEnd ? o.quietStart * 60 : null;
  const start = dayEnd !== null ? toMinutes(o.dayStart) ?? 0 : o.quietStart !== o.quietEnd ? o.quietEnd * 60 : 0;
  if (end === null || end <= start) return target; // no evening end, or it is after midnight
  if (end >= target + STAR_JAR_LEAD_MIN) return target;
  return Math.max(start, end - STAR_JAR_LEAD_MIN);
}

/** 'HH:MM' label for the Me screen, e.g. 8:00 PM. */
export function formatClock(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** Today's Star Jar row: done only if it was finished today; a row from an earlier day counts as not done. */
function starJarDue(rows: ReminderRow[], date: string): ReminderRow | null {
  const r = rows.find((x) => x.card_id === STAR_JAR_CARD);
  if (!r || !r.bell_on) return null;
  if (r.done && r.for_date === date) return null;
  return r;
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
  /** local date the Star Jar evening reminder was last sent */
  lastStarJar?: string | null;
  /** when the most recent card was completed (ISO). null = nothing pending */
  lastCompletedAt?: string | null;
  /** true = the 5-minute follow-up for lastCompletedAt was already sent, or there is nothing to send */
  followUpSent?: boolean;
}

export type Plan =
  | { kind: 'morning'; notice: Notice; claim: { last_morning: string } }
  | { kind: 'starjar'; notice: Notice; claim: { last_starjar: string } }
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
 * Star Jar: once per local day at STAR_JAR_REMINDER_HOUR (or earlier when the day ends earlier, see starJarMinutes),
 *           only if the Star Jar is not done today. It never comes up in the follow-up or hourly reminders.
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

  // Star Jar: once per local day at its evening time (in the user's own zone), only if not done today with its bell on.
  const jarAt = starJarMinutes({ dayStart: o.dayStart, dayEnd: o.dayEnd, quietStart: o.quietStart, quietEnd: o.quietEnd });
  const jarClose = end !== null && end > jarAt ? Math.min(jarAt + STAR_JAR_WINDOW_MIN, end) : jarAt + STAR_JAR_WINDOW_MIN;
  if (now >= jarAt && now < jarClose && o.lastStarJar !== local.date) {
    const jar = starJarDue(rows, local.date);
    if (jar) return { kind: 'starjar', notice: cardNotice(jar), claim: { last_starjar: local.date } };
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
