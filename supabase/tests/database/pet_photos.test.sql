-- Pet photo gallery rules (task 028). Run with: npm run db:test
begin;

create extension if not exists pgtap with schema extensions;

select no_plan();

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'alice@example.com'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'carol@example.com'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bob@example.com');

insert into public.households (id, name) values
  ('a0000000-0000-0000-0000-000000000000', 'Household A'),
  ('b0000000-0000-0000-0000-000000000000', 'Household B');
insert into public.household_members (household_id, user_id, role, display_name) values
  ('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'owner', 'Alice'),
  ('a0000000-0000-0000-0000-000000000000', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'member', 'Carol'),
  ('b0000000-0000-0000-0000-000000000000', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'owner', 'Bob');
insert into public.pets (id, household_id, name, species) values
  ('0000000a-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000000', 'Rex', 'dog'),
  ('0000000b-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000000', 'Tom', 'cat');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.pet_photos'::regclass),
  'pet_photos has row-level security'
);

-- Alice adds a photo of Rex
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.pet_photos (id, pet_id, household_id, path) values (
       '00000000-0000-0000-0000-0000000000f1',
       '0000000a-0000-0000-0000-000000000001',
       'a0000000-0000-0000-0000-000000000000',
       'a0000000-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000001/gallery/one.jpg') $$,
  'a member can add a photo of their pet'
);
select results_eq(
  $$ select household_id::text, uploaded_by::text from public.pet_photos $$,
  $$ values ('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') $$,
  'the photo records the household and who uploaded it'
);
select throws_ok(
  $$ insert into public.pet_photos (pet_id, household_id, path) values (
       '0000000a-0000-0000-0000-000000000001',
       'a0000000-0000-0000-0000-000000000000',
       'b0000000-0000-0000-0000-000000000000/0000000b-0000-0000-0000-000000000001/gallery/x.jpg') $$,
  '23514', null,
  'a photo cannot point at a file in another pet''s folder'
);
select throws_ok(
  $$ insert into public.pet_photos (pet_id, household_id, path) values (
       '0000000a-0000-0000-0000-000000000001',
       'a0000000-0000-0000-0000-000000000000',
       'a0000000-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000001/profile.jpg') $$,
  '23514', null,
  'a gallery photo must be in the pet''s gallery folder'
);
select throws_ok(
  $$ insert into public.pet_photos (pet_id, household_id, path, uploaded_by) values (
       '0000000a-0000-0000-0000-000000000001',
       'a0000000-0000-0000-0000-000000000000',
       'a0000000-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000001/gallery/two.jpg',
       'cccccccc-cccc-cccc-cccc-cccccccccccc') $$,
  '42501', null,
  'a member cannot add a photo in someone else''s name'
);
select throws_ok(
  $$ update public.pet_photos set path = path || '.bak' $$,
  '42501', null,
  'photos cannot be edited'
);

-- Carol, in the same household, sees it
select set_config('request.jwt.claims',
  '{"sub":"cccccccc-cccc-cccc-cccc-cccccccccccc","role":"authenticated"}', true);
select results_eq(
  $$ select count(*)::int from public.pet_photos $$,
  $$ values (1) $$,
  'another member of the household sees the photo'
);

-- Bob, in another household, can't see, add or delete
select set_config('request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);
select is_empty(
  $$ select 1 from public.pet_photos $$,
  'another household cannot see the photo'
);
select throws_ok(
  $$ insert into public.pet_photos (pet_id, household_id, path) values (
       '0000000a-0000-0000-0000-000000000001',
       'b0000000-0000-0000-0000-000000000000',
       'b0000000-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000001/gallery/x.jpg') $$,
  null, null,
  'another household cannot add a photo of the pet'
);
delete from public.pet_photos;
reset role;
select results_eq(
  $$ select count(*)::int from public.pet_photos $$,
  $$ values (1) $$,
  'another household cannot delete the photo'
);

-- Carol deletes it
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"cccccccc-cccc-cccc-cccc-cccccccccccc","role":"authenticated"}', true);
select lives_ok(
  $$ delete from public.pet_photos where id = '00000000-0000-0000-0000-0000000000f1' $$,
  'a member can delete a household photo'
);
reset role;
select is_empty($$ select 1 from public.pet_photos $$, 'the photo is gone');

-- Removing the pet removes its photos
insert into public.pet_photos (pet_id, household_id, path) values (
  '0000000a-0000-0000-0000-000000000001',
  'a0000000-0000-0000-0000-000000000000',
  'a0000000-0000-0000-0000-000000000000/0000000a-0000-0000-0000-000000000001/gallery/three.jpg');
delete from public.pets where id = '0000000a-0000-0000-0000-000000000001';
select is_empty($$ select 1 from public.pet_photos $$, 'deleting a pet deletes its photos');

-- Signed-out visitors
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(
  $$ select 1 from public.pet_photos $$,
  '42501', null,
  'signed-out visitors cannot read pet photos'
);

reset role;
select * from finish();
rollback;
