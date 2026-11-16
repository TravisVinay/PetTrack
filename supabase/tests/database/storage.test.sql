-- Pet photo storage rules. Run with: npm run db:test
begin;

create extension if not exists pgtap with schema extensions;

select no_plan();

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'alice@example.com'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bob@example.com');

insert into public.households (id, name) values
  ('a0000000-0000-0000-0000-000000000000', 'Household A'),
  ('b0000000-0000-0000-0000-000000000000', 'Household B');
insert into public.household_members (household_id, user_id, role, display_name) values
  ('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'owner', 'Alice'),
  ('b0000000-0000-0000-0000-000000000000', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'owner', 'Bob');

select results_eq(
  $$ select public from storage.buckets where id = 'pet-photos' $$,
  $$ values (false) $$,
  'the pet-photos bucket exists and is private'
);

-- Alice uploads a photo for her household
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);

select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('pet-photos', 'a0000000-0000-0000-0000-000000000000/pet1/photo.jpg') $$,
  'a member can upload a photo under their household''s folder'
);
select results_eq(
  $$ select count(*)::int from storage.objects where bucket_id = 'pet-photos' $$,
  $$ values (1) $$,
  'a member can see their household''s photo'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('pet-photos', 'b0000000-0000-0000-0000-000000000000/pet9/photo.jpg') $$,
  '42501', null,
  'a member cannot upload into another household''s folder'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('pet-photos', 'loose-file.jpg') $$,
  '42501', null,
  'a path without a household folder is rejected'
);

-- Bob cannot see or remove it
select set_config('request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);

select is_empty(
  $$ select 1 from storage.objects where bucket_id = 'pet-photos' $$,
  'another household cannot see the photo'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('pet-photos', 'a0000000-0000-0000-0000-000000000000/pet1/intruder.jpg') $$,
  '42501', null,
  'another household cannot upload into the folder'
);

-- Signed-out visitors
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is_empty(
  $$ select 1 from storage.objects where bucket_id = 'pet-photos' $$,
  'signed-out visitors cannot see pet photos'
);

reset role;
select * from finish();
rollback;
