-- Push subscription tests (task 026). Run with: npm run db:test
begin;

create extension if not exists pgtap with schema extensions;

select no_plan();

-- Olive and Mo share a household; Sam has his own.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'olive@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'mo@example.com'),
  ('55555555-5555-5555-5555-555555555555', 'sam@example.com');

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('55555555-5555-5555-5555-555555555555');
select public.create_household('Sam''s place', 'Sam');
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select public.create_household('The Olives', 'Olive');
reset role;

select set_config('test.olives',
  (select id::text from public.households where name = 'The Olives'), true);
select set_config('test.sams',
  (select id::text from public.households where name = 'Sam''s place'), true);
insert into public.household_members (household_id, user_id, display_name)
values (current_setting('test.olives')::uuid, '22222222-2222-2222-2222-222222222222', 'Mo');

set local role authenticated;

-- Olive turns notifications on for her phone
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select lives_ok(
  $$ insert into public.push_subscriptions (household_id, endpoint, p256dh, auth, time_zone)
     values (current_setting('test.olives')::uuid, 'https://push.example.com/olive-phone',
             'key', 'secret', 'America/Chicago') $$,
  'a member can add their own device'
);
select is(
  (select user_id::text from public.push_subscriptions),
  '11111111-1111-1111-1111-111111111111',
  'the device belongs to the person who added it'
);
select lives_ok(
  $$ insert into public.push_subscriptions (household_id, endpoint, p256dh, auth, time_zone)
     values (current_setting('test.olives')::uuid, 'https://push.example.com/olive-phone',
             'new-key', 'new-secret', 'America/Denver')
     on conflict (user_id, endpoint) do update
       set p256dh = excluded.p256dh, auth = excluded.auth, time_zone = excluded.time_zone $$,
  'subscribing the same device again updates it'
);
select is(
  (select count(*)::int from public.push_subscriptions), 1,
  'still one row for the device'
);
select throws_ok(
  $$ insert into public.push_subscriptions (household_id, endpoint, p256dh, auth)
     values (current_setting('test.sams')::uuid, 'https://push.example.com/x', 'k', 'a') $$,
  '42501', null,
  'nobody can add a device to a household they are not in'
);
select throws_ok(
  $$ insert into public.push_subscriptions (household_id, user_id, endpoint, p256dh, auth)
     values (current_setting('test.olives')::uuid, '22222222-2222-2222-2222-222222222222',
             'https://push.example.com/y', 'k', 'a') $$,
  '42501', null,
  'nobody can add a device for someone else'
);
select throws_ok(
  $$ insert into public.push_subscriptions (household_id, endpoint, p256dh, auth)
     values (current_setting('test.olives')::uuid, 'http://push.example.com/z', 'k', 'a') $$,
  '23514', null,
  'push endpoints must be https'
);

-- Others can't see or remove it, even in the same household
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select is_empty(
  $$ select 1 from public.push_subscriptions $$,
  'a fellow member cannot see someone else''s devices'
);
delete from public.push_subscriptions;
select pg_temp.act_as('55555555-5555-5555-5555-555555555555');
select is_empty(
  $$ select 1 from public.push_subscriptions $$,
  'another household cannot see the device'
);

-- The sent log is for the server only
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select throws_ok(
  $$ select * from public.push_sent $$,
  '42501', null,
  'members cannot read the sent log'
);
select is(
  (select count(*)::int from public.push_subscriptions), 1,
  'the owner still sees their device (others could not delete it)'
);

-- Leaving the household removes the person's devices
reset role;
delete from public.household_members
where user_id = '11111111-1111-1111-1111-111111111111';
select is_empty(
  $$ select 1 from public.push_subscriptions $$,
  'leaving the household removes the person''s devices'
);

-- Signed-out visitors get nothing
set local role anon;
select throws_ok(
  $$ select * from public.push_subscriptions $$,
  '42501', null,
  'signed-out visitors cannot read devices'
);
reset role;

select isnt_empty(
  $$ select 1 from cron.job where jobname = 'send-push-reminders' and schedule = '*/10 * * * *' $$,
  'reminders are sent every 10 minutes'
);

select * from finish();
rollback;
