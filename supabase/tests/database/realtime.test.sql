-- Live sync tests: care log changes are broadcast on the household's private
-- channel, and only that household's members may receive them.
-- Run with: npm run db:test. Rolled back at the end.
begin;

create extension if not exists pgtap with schema extensions;

select no_plan();

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'alice@example.com'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bob@example.com');

-- Alice sets up household A with a pet; Bob sets up household B.
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
select public.create_household('Household A', 'Alice');
insert into public.pets (id, household_id, name, species)
select '0000000a-0000-0000-0000-000000000001', id, 'Rex', 'dog' from public.households;

select set_config('request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);
select public.create_household('Household B', 'Bob');

reset role;
select set_config('test.topic_a',
  'household:' || (select id from public.households where name = 'Household A'), true);
delete from realtime.messages;

-- ---------------------------------------------------------------------------
-- Changes are broadcast
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);

insert into public.care_logs (id, pet_id, type)
values ('0000000a-0000-0000-0000-0000000000a1', '0000000a-0000-0000-0000-000000000001', 'walked');
update public.care_logs set note = 'Long one' where id = '0000000a-0000-0000-0000-0000000000a1';
delete from public.care_logs where id = '0000000a-0000-0000-0000-0000000000a1';

reset role;
select results_eq(
  $$ select topic, event, private, payload->>'operation'
     from realtime.messages order by inserted_at, id $$,
  $$ values
     (current_setting('test.topic_a'), 'care_logs', true, 'INSERT'),
     (current_setting('test.topic_a'), 'care_logs', true, 'UPDATE'),
     (current_setting('test.topic_a'), 'care_logs', true, 'DELETE') $$,
  'adding, editing and deleting a log each broadcast privately on the household channel'
);

-- ---------------------------------------------------------------------------
-- Who may receive them (Realtime checks this policy when a client joins)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('realtime.topic', current_setting('test.topic_a'), true);

select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
select results_eq(
  $$ select count(*)::int from realtime.messages $$,
  $$ values (3) $$,
  'a member can receive their household''s changes'
);

select set_config('request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);
select results_eq(
  $$ select count(*)::int from realtime.messages $$,
  $$ values (0) $$,
  'someone from another household cannot receive them'
);

select set_config('realtime.topic', 'household:not-a-uuid', true);
select lives_ok(
  $$ select count(*) from realtime.messages $$,
  'a malformed channel name is refused without an error'
);
select results_eq(
  $$ select count(*)::int from realtime.messages $$,
  $$ values (0) $$,
  'a malformed channel name receives nothing'
);

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select set_config('realtime.topic', current_setting('test.topic_a'), true);
select is_empty(
  $$ select 1 from realtime.messages $$,
  'signed-out visitors cannot receive changes'
);

-- ---------------------------------------------------------------------------
-- Medications and doses are broadcast too (giving a dose, undoing it)
-- ---------------------------------------------------------------------------
reset role;
delete from realtime.messages;

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);

insert into public.medications (id, pet_id, name, times_of_day)
values ('0000000a-0000-0000-0000-0000000000b1', '0000000a-0000-0000-0000-000000000001',
        'Apoquel', '{08:00}');
insert into public.medication_doses (id, medication_id)
values ('0000000a-0000-0000-0000-0000000000c1', '0000000a-0000-0000-0000-0000000000b1');
delete from public.medication_doses where id = '0000000a-0000-0000-0000-0000000000c1';
update public.medications set active = false
where id = '0000000a-0000-0000-0000-0000000000b1';

reset role;
select results_eq(
  $$ select topic, event, private, payload->>'operation'
     from realtime.messages order by inserted_at, id $$,
  $$ values
     (current_setting('test.topic_a'), 'medications', true, 'INSERT'),
     (current_setting('test.topic_a'), 'medication_doses', true, 'INSERT'),
     (current_setting('test.topic_a'), 'medication_doses', true, 'DELETE'),
     (current_setting('test.topic_a'), 'medications', true, 'UPDATE') $$,
  'medication and dose changes broadcast privately on the household channel'
);

-- ---------------------------------------------------------------------------
-- Appointments are broadcast too
-- ---------------------------------------------------------------------------
reset role;
delete from realtime.messages;

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);

insert into public.appointments (id, pet_id, starts_at, reason)
values ('0000000a-0000-0000-0000-0000000000d1', '0000000a-0000-0000-0000-000000000001',
        '2026-12-01 15:30+00', 'Checkup');
update public.appointments set notes = 'Bring stool sample'
where id = '0000000a-0000-0000-0000-0000000000d1';
delete from public.appointments where id = '0000000a-0000-0000-0000-0000000000d1';

reset role;
select results_eq(
  $$ select topic, event, private, payload->>'operation'
     from realtime.messages order by inserted_at, id $$,
  $$ values
     (current_setting('test.topic_a'), 'appointments', true, 'INSERT'),
     (current_setting('test.topic_a'), 'appointments', true, 'UPDATE'),
     (current_setting('test.topic_a'), 'appointments', true, 'DELETE') $$,
  'appointment changes broadcast privately on the household channel'
);

select * from finish();
rollback;
