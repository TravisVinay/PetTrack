-- Push notifications for reminders (task 026).
--
-- push_subscriptions: one row per person per device that turned notifications
-- on. The composite foreign key to household_members means a subscription is
-- removed as soon as its owner leaves (or is removed from) the household.
--
-- push_sent: which reminder was sent to which device, so the send-reminders
-- Edge Function never sends one twice. Only that function (service role)
-- touches it; members have no access at all.
--
-- A pg_cron job calls send-reminders every 10 minutes. It reads the project
-- URL and a shared secret from Vault ('project_url', 'push_cron_secret') and
-- does nothing until both are set (see docs/PUSH_NOTIFICATIONS.md).

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  user_id uuid not null default auth.uid(),
  endpoint text not null check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 100),
  time_zone text not null default 'UTC' check (char_length(time_zone) between 1 and 64),
  created_at timestamptz not null default now(),
  unique (user_id, endpoint),
  foreign key (household_id, user_id)
    references public.household_members (household_id, user_id) on delete cascade
);
create index push_subscriptions_household_id_idx on public.push_subscriptions (household_id);

create table public.push_sent (
  subscription_id uuid not null references public.push_subscriptions (id) on delete cascade,
  reminder_key text not null,
  sent_at timestamptz not null default now(),
  primary key (subscription_id, reminder_key)
);
create index push_sent_sent_at_idx on public.push_sent (sent_at);

revoke all on table public.push_subscriptions, public.push_sent from anon, authenticated;

-- A person manages only their own devices, in a household they belong to.
grant select, insert, delete on public.push_subscriptions to authenticated;
grant update (household_id, endpoint, p256dh, auth, time_zone) on public.push_subscriptions to authenticated;

alter table public.push_subscriptions enable row level security;
alter table public.push_sent enable row level security;

create policy "people can view their own devices" on public.push_subscriptions
  for select to authenticated
  using (user_id = (select auth.uid()) and private.is_household_member(household_id));
create policy "people can add their own devices" on public.push_subscriptions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_household_member(household_id));
create policy "people can update their own devices" on public.push_subscriptions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.is_household_member(household_id));
create policy "people can remove their own devices" on public.push_subscriptions
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- push_sent: RLS on with no policies, so only the service role can use it.

-- ---------------------------------------------------------------------------
-- Schedule
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'send-push-reminders',
  '*/10 * * * *',
  $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
      || '/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  )
  where exists (select 1 from vault.decrypted_secrets where name = 'project_url')
    and exists (select 1 from vault.decrypted_secrets where name = 'push_cron_secret');
  $job$
);
