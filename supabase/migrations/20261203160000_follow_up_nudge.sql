-- 5-minute follow-up after a card is finished, then the usual hourly reminder.
-- Cron ticks every 5 minutes (free pg_cron). The function still only sends the
-- on-the-hour nudge once per hour; the extra ticks are for the follow-up.

alter table public.reminders
  add column if not exists completed_at timestamptz;

alter table public.push_subscriptions
  add column if not exists last_completed_at timestamptz,
  add column if not exists follow_up_sent boolean not null default true;

-- Keep last_completed_at / follow_up_sent in sync when the app writes completed_at
-- (including Undo, which clears it). A newer completion arms a follow-up; a cleared
-- or older timestamp cancels a pending one.
create or replace function public.sync_last_completed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  latest timestamptz;
begin
  uid := coalesce(NEW.user_id, OLD.user_id);
  select max(completed_at) into latest
    from public.reminders
    where user_id = uid and done = true and completed_at is not null;

  update public.push_subscriptions
    set
      last_completed_at = latest,
      follow_up_sent = case
        when latest is null then true
        when last_completed_at is null or latest > last_completed_at then false
        when latest < last_completed_at then true
        else follow_up_sent
      end
    where user_id = uid;

  return coalesce(NEW, OLD);
end;
$$;

drop trigger if exists reminders_sync_last_completed on public.reminders;
create trigger reminders_sync_last_completed
  after insert or update of done, completed_at or delete
  on public.reminders
  for each row execute function public.sync_last_completed();

select cron.unschedule('send-reminders-hourly')
  where exists (select 1 from cron.job where jobname = 'send-reminders-hourly');
select cron.unschedule('send-reminders-tick')
  where exists (select 1 from cron.job where jobname = 'send-reminders-tick');
select cron.schedule(
  'send-reminders-tick',
  '*/5 * * * *',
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
