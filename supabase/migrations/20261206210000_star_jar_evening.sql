-- Star Jar gets one evening reminder (20:00 in each user's own time zone, see STAR_JAR_REMINDER_HOUR in
-- functions/_shared/select.ts) instead of the daytime hourly / follow-up reminders.
-- The IANA zone is already stored per device in push_subscriptions.tz (sent by the app from
-- Intl.DateTimeFormat().resolvedOptions().timeZone), so only a once-per-day marker is needed.
-- No new tables, no policy changes: row level security stays exactly as it is. The 5-minute cron is unchanged.
alter table public.push_subscriptions
  add column if not exists last_starjar date; -- local date the Star Jar evening reminder was last claimed
