// The Star Jar's evening reminder time, worked out exactly like the backend does (same shared code, same inputs).
import { STAR_JAR_CARD, STAR_JAR_REMINDER_HOUR, formatClock, starJarMinutes } from '../../supabase/functions/_shared/select';
import { effectiveQuiet, type NotifyPrefs } from './prefs';

export { STAR_JAR_CARD, STAR_JAR_REMINDER_HOUR };

/** Minutes after local midnight, from the same values the app sends to the reminders backend. */
export function starJarReminderMinutes(p: NotifyPrefs): number {
  const q = effectiveQuiet(p);
  return starJarMinutes({ dayStart: p.dayStart, dayEnd: p.dayEnd, quietStart: q.start, quietEnd: q.end });
}

/** "8:00 PM", or "Off" when the Star Jar bell is switched off. */
export function starJarReminderLabel(p: NotifyPrefs): string {
  if (p.bellsOff.includes(STAR_JAR_CARD)) return 'Off';
  return formatClock(starJarReminderMinutes(p));
}

/** True when the user's evening ends early enough that the reminder moved earlier than the usual hour. */
export const starJarMoved = (p: NotifyPrefs) => starJarReminderMinutes(p) !== STAR_JAR_REMINDER_HOUR * 60;
