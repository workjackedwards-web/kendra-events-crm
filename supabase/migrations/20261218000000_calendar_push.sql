-- Calendar feed + phone notifications.
-- Safe to run more than once.

-- A private link per person for subscribing to the calendar in Outlook / iPhone.
create table if not exists public.calendar_feeds (
  owner_id uuid primary key default auth.uid() references auth.users on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  include_tasks boolean not null default false,
  created_at timestamptz not null default now()
);

-- One row per phone/laptop that allowed notifications.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  device text,
  created_at timestamptz not null default now(),
  last_sent_on date
);

alter table public.calendar_feeds enable row level security;
alter table public.push_subscriptions enable row level security;
drop policy if exists "own rows" on public.calendar_feeds;
drop policy if exists "own rows" on public.push_subscriptions;
create policy "own rows" on public.calendar_feeds for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own rows" on public.push_subscriptions for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
grant select, insert, update, delete on public.calendar_feeds, public.push_subscriptions to authenticated;

-- Server-only settings (notification keys, the daily job's password).
-- Row level security with no policies: only the server can read it.
create table if not exists public.app_secrets (
  name text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
insert into public.app_secrets (name, value)
values ('cron_secret', encode(extensions.gen_random_bytes(24), 'hex'))
on conflict (name) do nothing;

-- Daily reminder: runs at 12:00 and 13:00 UTC; the function only sends at 8 AM Charleston time
-- (so it stays at 8 AM through daylight saving changes).
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$
begin
  perform cron.unschedule('daily-reminders');
exception when others then null;
end $$;

select cron.schedule(
  'daily-reminders',
  '0 12,13 * * *',
  $job$
  select net.http_post(
    url := 'https://tvbbduoxrvyacwrykecl.supabase.co/functions/v1/push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select value from public.app_secrets where name = 'cron_secret')
    ),
    body := '{"action":"daily"}'::jsonb,
    timeout_milliseconds := 30000
  );
  $job$
);
