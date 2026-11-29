-- Row-level security tests. Run with: npm run db:test
-- Everything happens inside one transaction that is rolled back at the end.
begin;

create extension if not exists pgtap with schema extensions;

select no_plan();

-- Three users: Alice owns household A, Bob owns household B, Carol joins A later.
insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'alice@example.com'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bob@example.com'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'carol@example.com');

-- ---------------------------------------------------------------------------
-- Alice sets up household A
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);

select lives_ok(
  $$ select public.create_household('Household A', 'Alice') $$,
  'a signed-in user can create a household'
);
select results_eq(
  $$ select role from public.household_members where user_id = auth.uid() $$,
  $$ values ('owner') $$,
  'the creator becomes the owner'
);
select lives_ok(
  $$ insert into public.pets (id, household_id, name, species)
     select '0000000a-0000-0000-0000-000000000001', id, 'Rex', 'dog' from public.households $$,
  'a member can add a pet to their household'
);
select lives_ok(
  $$ update public.pets set feedings = '{Breakfast,Dinner}', quick_logs = '{walked}'
     where id = '0000000a-0000-0000-0000-000000000001' $$,
  'a member can set a pet''s care routine'
);
select throws_ok(
  $$ update public.pets set quick_logs = '{flying}'
     where id = '0000000a-0000-0000-0000-000000000001' $$,
  '23514', null,
  'only known quick-log buttons are accepted'
);
select lives_ok(
  $$ insert into public.care_logs (pet_id, type, label)
     values ('0000000a-0000-0000-0000-000000000001', 'fed', 'Breakfast') $$,
  'a member can log care for their pet'
);
select results_eq(
  $$ select l.household_id = p.household_id and l.logged_by = auth.uid()
     from public.care_logs l join public.pets p on p.id = l.pet_id $$,
  $$ values (true) $$,
  'a care log gets its household from the pet and its author from the session'
);
select lives_ok(
  $$ insert into public.medications (id, pet_id, name)
     values ('0000000a-0000-0000-0000-000000000002', '0000000a-0000-0000-0000-000000000001', 'Apoquel') $$,
  'a member can add a medication'
);
select lives_ok(
  $$ insert into public.medication_doses (medication_id)
     values ('0000000a-0000-0000-0000-000000000002') $$,
  'a member can record a dose'
);
select lives_ok(
  $$ insert into public.symptom_checks (pet_id, input, urgency)
     values ('0000000a-0000-0000-0000-000000000001', '{}', 'emergency') $$,
  'a member can save a symptom check'
);
-- The emergency screen saves checks the way the app does it offline: with an
-- id made on the phone and the time it was seen, and it may send one twice.
select lives_ok(
  $$ insert into public.symptom_checks
       (id, pet_id, household_id, input, red_flags, result, urgency, created_at)
     select '0000000a-0000-0000-0000-0000000000e1', '0000000a-0000-0000-0000-000000000001',
            household_id, '{"flags":["seizure"],"toxins":[]}', '{seizure}', null,
            'emergency', now() - interval '2 hours'
     from public.pets where id = '0000000a-0000-0000-0000-000000000001' $$,
  'a member can save an offline emergency check with its own id and time'
);
select throws_ok(
  $$ insert into public.symptom_checks (id, pet_id, input, urgency)
     values ('0000000a-0000-0000-0000-0000000000e1',
             '0000000a-0000-0000-0000-000000000001', '{}', 'emergency') $$,
  '23505', null,
  'sending the same check again is refused as a duplicate (the app treats it as saved)'
);

reset role;
select set_config('test.household_a',
  (select id::text from public.households where name = 'Household A'), true);

-- ---------------------------------------------------------------------------
-- Bob sets up household B, then tries to reach into household A
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);

select lives_ok(
  $$ select public.create_household('Household B', 'Bob') $$,
  'a second user can create their own household'
);
select lives_ok(
  $$ insert into public.pets (id, household_id, name, species)
     select '0000000b-0000-0000-0000-000000000001', id, 'Tom', 'cat' from public.households $$,
  'Bob can add a pet to household B'
);

select results_eq(
  $$ select name from public.pets $$,
  $$ values ('Tom') $$,
  'Bob sees only his own household''s pets'
);
select is_empty(
  $$ select 1 from public.pets where id = '0000000a-0000-0000-0000-000000000001' $$,
  'Bob cannot read household A''s pet'
);
select results_eq(
  $$ select name from public.households $$,
  $$ values ('Household B') $$,
  'Bob cannot see household A'
);
select is_empty(
  $$ select 1 from public.household_members where display_name = 'Alice' $$,
  'Bob cannot see household A''s members'
);
select is_empty($$ select 1 from public.care_logs $$, 'Bob cannot read household A''s care logs');
select is_empty(
  $$ select 1 from public.last_care_logs $$,
  'Bob cannot read household A''s logs through the last_care_logs view'
);
select is_empty($$ select 1 from public.medications $$, 'Bob cannot read household A''s medications');
select is_empty($$ select 1 from public.medication_doses $$, 'Bob cannot read household A''s doses');
select is_empty($$ select 1 from public.symptom_checks $$, 'Bob cannot read household A''s symptom checks');

select throws_ok(
  $$ insert into public.pets (household_id, name, species)
     values (current_setting('test.household_a')::uuid, 'Intruder', 'dog') $$,
  '42501', null,
  'Bob cannot add a pet to household A'
);
select throws_ok(
  $$ insert into public.care_logs (pet_id, type)
     values ('0000000a-0000-0000-0000-000000000001', 'fed') $$,
  '42501', null,
  'Bob cannot log care for household A''s pet'
);
select throws_ok(
  $$ insert into public.medication_doses (medication_id)
     values ('0000000a-0000-0000-0000-000000000002') $$,
  '42501', null,
  'Bob cannot record a dose for household A''s medication'
);
select throws_ok(
  $$ insert into public.household_members (household_id, user_id, display_name)
     values (current_setting('test.household_a')::uuid, auth.uid(), 'Bob') $$,
  '42501', null,
  'Bob cannot add himself to household A'
);
select throws_ok(
  $$ insert into public.households (name) values ('Sneaky') $$,
  '42501', null,
  'households can only be created through create_household()'
);
select throws_ok(
  $$ update public.household_members set role = 'owner' $$,
  '42501', null,
  'nobody can change a membership role directly'
);

-- A forged household_id is ignored: the row lands in the pet's real household.
insert into public.care_logs (pet_id, household_id, type)
values ('0000000b-0000-0000-0000-000000000001', current_setting('test.household_a')::uuid, 'walked');
select results_eq(
  $$ select count(*)::int from public.care_logs where type = 'walked' $$,
  $$ values (1) $$,
  'a forged household_id is replaced with the pet''s real household'
);

-- These affect zero rows because RLS hides household A's rows from Bob.
update public.pets set name = 'Hacked' where id = '0000000a-0000-0000-0000-000000000001';
delete from public.pets where id = '0000000a-0000-0000-0000-000000000001';
delete from public.households where id = current_setting('test.household_a')::uuid;

reset role;
select results_eq(
  $$ select name from public.pets where id = '0000000a-0000-0000-0000-000000000001' $$,
  $$ values ('Rex') $$,
  'Bob''s update and delete of household A''s pet changed nothing'
);
select results_eq(
  $$ select count(*)::int from public.care_logs
     where type = 'walked' and household_id = current_setting('test.household_a')::uuid $$,
  $$ values (0) $$,
  'no forged care log reached household A'
);

-- ---------------------------------------------------------------------------
-- Alice: things even a legitimate member must not be able to do
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);

select throws_ok(
  $$ insert into public.care_logs (pet_id, type, logged_by)
     values ('0000000a-0000-0000-0000-000000000001', 'fed', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') $$,
  '42501', null,
  'a member cannot log care under someone else''s name'
);
select throws_ok(
  $$ update public.symptom_checks set urgency = 'monitor' $$,
  '42501', null,
  'a saved symptom check cannot be edited (urgency can''t be lowered)'
);
select throws_ok(
  $$ update public.pets set household_id = gen_random_uuid() $$,
  '42501', null,
  'a pet cannot be moved to another household'
);

-- ---------------------------------------------------------------------------
-- Carol joins household A (as the invite flow will do) and gains access
-- ---------------------------------------------------------------------------
reset role;
insert into public.household_members (household_id, user_id, display_name)
values (current_setting('test.household_a')::uuid, 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'Carol');

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"cccccccc-cccc-cccc-cccc-cccccccccccc","role":"authenticated"}', true);

select results_eq(
  $$ select name from public.pets $$,
  $$ values ('Rex') $$,
  'a new member sees the household''s pets'
);
select results_eq(
  $$ select count(*)::int from public.care_logs $$,
  $$ values (1) $$,
  'a new member sees the household''s care logs'
);
select results_eq(
  $$ select type from public.last_care_logs $$,
  $$ values ('fed') $$,
  'a member sees their household''s latest logs through the view'
);

-- zero rows: only owners can delete a household or remove other members
delete from public.households;
delete from public.household_members where display_name = 'Alice';

reset role;
select results_eq(
  $$ select count(*)::int from public.household_members
     where household_id = current_setting('test.household_a')::uuid $$,
  $$ values (2) $$,
  'a non-owner member cannot delete the household or remove the owner'
);

-- ---------------------------------------------------------------------------
-- Signed-out visitors get nothing
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok($$ select * from public.pets $$, '42501', null, 'anon cannot read pets');
select throws_ok($$ select * from public.households $$, '42501', null, 'anon cannot read households');
select throws_ok(
  $$ select * from public.last_care_logs $$,
  '42501', null,
  'anon cannot read the last_care_logs view'
);
select throws_ok(
  $$ select public.create_household('Nope', 'Nobody') $$,
  '42501', null,
  'anon cannot create a household'
);

reset role;
select * from finish();
rollback;
