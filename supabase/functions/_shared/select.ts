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
  date: string; // 'YYYY-MM-DD'
}

/** Local hour and date for an instant in an IANA time zone. Falls back to UTC for a bad zone. */
export function localTime(at: Date, tz: string): LocalTime {
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  } catch {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  }
  const p: Record<string, string> = {};
  for (const x of fmt.formatToParts(at)) p[x.type] = x.value;
  return { hour: Number(p.hour) % 24, date: `${p.year}-${p.month}-${p.day}` };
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

/** One notification for this hour naming the current card, or null when nothing is due or it is quiet time. */
export function buildNotice(
  rows: ReminderRow[],
  at: Date,
  opts: { tz: string; quietStart: number; quietEnd: number; enabled: boolean },
): Notice | null {
  if (!opts.enabled) return null;
  const local = localTime(at, opts.tz);
  if (inQuietHours(local.hour, opts.quietStart, opts.quietEnd)) return null;
  const cur = currentReminder(rows, local);
  if (!cur) return null;
  return { title: 'Stardust Quest', body: `Time for: ${cur.title}`, card_id: cur.card_id };
}
