-- Hourly push reminders: tables, row level security, cron.
create table if not exists public.push_subscriptions (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  tz text not null default 'UTC',
  quiet_start smallint not null default 22 check (quiet_start between 0 and 23),
  quiet_end smallint not null default 8 check (quiet_end between 0 and 23),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, endpoint)
);

create table if not exists public.reminders (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  card_id text not null,
  title text not null,
  bell_on boolean not null default true,
  done boolean not null default false,
  position smallint not null default 0, -- order of the card in today's list
  for_date date not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id)
);

alter table public.push_subscriptions enable row level security;
alter table public.reminders enable row level security;
alter table public.push_subscriptions force row level security;
alter table public.reminders force row level security;

drop policy if exists "own subscriptions" on public.push_subscriptions;
create policy "own subscriptions" on public.push_subscriptions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own reminders" on public.reminders;
create policy "own reminders" on public.reminders
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.push_subscriptions, public.reminders from anon;
grant select, insert, update, delete on public.push_subscriptions, public.reminders to authenticated;

grant select, insert, update, delete on public.push_subscriptions, public.reminders to service_role;

-- Hourly job. The shared secret lives in Supabase Vault (name: cron_secret), never in this file.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('send-reminders-hourly')
  where exists (select 1 from cron.job where jobname = 'send-reminders-hourly');
select cron.schedule(
  'send-reminders-hourly',
  '0 * * * *',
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
