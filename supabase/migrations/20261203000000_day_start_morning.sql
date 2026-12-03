-- Feedback round 3: the user's day start/end and once-per-day send markers.
alter table public.push_subscriptions
  add column if not exists day_start time,          -- null = not set (no morning message)
  add column if not exists day_end time,
  add column if not exists last_morning date,       -- local date the morning push was last claimed
  add column if not exists last_hourly text;        -- local 'YYYY-MM-DDTHH' of the last hourly push claimed

-- Run every 15 minutes so a morning message can land at the exact minute of the day start.
-- (The function itself only sends the hourly nudge in the first 15 minutes of an hour.)
select cron.unschedule('send-reminders-hourly')
  where exists (select 1 from cron.job where jobname = 'send-reminders-hourly');
select cron.unschedule('send-reminders-tick')
  where exists (select 1 from cron.job where jobname = 'send-reminders-tick');
select cron.schedule(
  'send-reminders-tick',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://mvilexsvrqmcxhugszbg.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);
