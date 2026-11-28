-- Household invite tests. Run with: npm run db:test
begin;

create extension if not exists pgtap with schema extensions;

select no_plan();

-- Olive owns a household. Mo will be a member, Dee and Eve want to join,
-- Sam owns a different household.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'olive@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'mo@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'dee@example.com'),
  ('44444444-4444-4444-4444-444444444444', 'eve@example.com'),
  ('55555555-5555-5555-5555-555555555555', 'sam@example.com');

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- Sam's household
select pg_temp.act_as('55555555-5555-5555-5555-555555555555');
select public.create_household('Sam''s place', 'Sam');

-- Olive's household and invites
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select public.create_household('The Olives', 'Olive');
reset role;
select set_config('test.hid',
  (select id::text from public.households where name = 'The Olives'), true);
set local role authenticated;

select lives_ok(
  $$ select set_config('test.single',
       (public.create_household_invite(current_setting('test.hid')::uuid, true, 7)).code, true) $$,
  'an owner can create a single-use invite'
);
select lives_ok(
  $$ select set_config('test.multi',
       (public.create_household_invite(current_setting('test.hid')::uuid, false, 3)).code, true) $$,
  'an owner can create a multi-use invite'
);
select ok(
  current_setting('test.single') ~ '^[A-Za-z0-9_-]{12}$'
    and current_setting('test.single') <> current_setting('test.multi'),
  'codes are 12 URL-safe characters and unique'
);
select results_eq(
  $$ select max_uses, created_by::text from public.household_invites order by max_uses nulls last $$,
  $$ values (1, '11111111-1111-1111-1111-111111111111'), (null, '11111111-1111-1111-1111-111111111111') $$,
  'single-use invites allow one use, multi-use any number; creator is recorded'
);
select ok(
  (select bool_and(expires_at > now() + interval '2 days' and expires_at < now() + interval '8 days')
   from public.household_invites),
  'invites expire after the requested number of days'
);
select throws_ok(
  $$ select public.create_household_invite(current_setting('test.hid')::uuid, true, 0) $$,
  '22023', null,
  'an invite must last at least a day'
);
select throws_ok(
  $$ select public.create_household_invite(current_setting('test.hid')::uuid, true, 31) $$,
  '22023', null,
  'an invite can last at most 30 days'
);
select throws_ok(
  $$ insert into public.household_invites (household_id, code, expires_at)
     values (current_setting('test.hid')::uuid, 'mine', now() + interval '1 day') $$,
  '42501', null,
  'invites cannot be inserted directly (codes always come from the function)'
);

-- ---------------------------------------------------------------------------
-- Dee previews and joins with the single-use link
-- ---------------------------------------------------------------------------
select pg_temp.act_as('33333333-3333-3333-3333-333333333333');

select results_eq(
  $$ select household_name, invited_by, status
     from public.get_household_invite(current_setting('test.single')) $$,
  $$ values ('The Olives', 'Olive', 'valid') $$,
  'someone with the code sees the household name, who invited them, and that it is valid'
);
select is_empty(
  $$ select * from public.get_household_invite('not-a-real-code') $$,
  'an unknown code shows nothing'
);
select is_empty(
  $$ select * from public.household_invites $$,
  'non-members cannot list invites'
);
select is_empty(
  $$ select * from public.pets $$,
  'before joining, Dee sees no pets'
);
select lives_ok(
  $$ select public.join_household(current_setting('test.single'), '  Dee  ') $$,
  'a signed-in user without a household can join with a valid code'
);
select results_eq(
  $$ select role, display_name from public.household_members
     where user_id = '33333333-3333-3333-3333-333333333333' $$,
  $$ values ('member', 'Dee') $$,
  'the joiner becomes a member (not owner) with a trimmed name'
);
select results_eq(
  $$ select name from public.households $$,
  $$ values ('The Olives') $$,
  'after joining, the household is visible'
);
select lives_ok(
  $$ select public.join_household(current_setting('test.single'), 'Dee') $$,
  'opening the link again after joining is harmless'
);
select results_eq(
  $$ select status from public.get_household_invite(current_setting('test.single')) $$,
  $$ values ('already_member') $$,
  'the preview tells a member they are already in'
);
select is_empty(
  $$ select * from public.household_invites $$,
  'plain members cannot list invites'
);
select throws_ok(
  $$ select public.create_household_invite(current_setting('test.hid')::uuid) $$,
  '42501', null,
  'plain members cannot create invites'
);

-- ---------------------------------------------------------------------------
-- Eve: the single-use link is spent; the multi-use one still works
-- ---------------------------------------------------------------------------
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');

select results_eq(
  $$ select status from public.get_household_invite(current_setting('test.single')) $$,
  $$ values ('used_up') $$,
  'a used single-use invite shows as used up'
);
select throws_like(
  $$ select public.join_household(current_setting('test.single'), 'Eve') $$,
  '%already been used%',
  'a used single-use invite cannot be used again'
);
select throws_like(
  $$ select public.join_household('not-a-real-code', 'Eve') $$,
  '%isn''t valid%',
  'an unknown code cannot be used'
);
select lives_ok(
  $$ select public.join_household(current_setting('test.multi'), 'Eve') $$,
  'a multi-use invite works for a second person'
);

-- Mo joins too, then the multi-use invite still counts uses
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select lives_ok(
  $$ select public.join_household(current_setting('test.multi'), 'Mo') $$,
  'a multi-use invite works for a third person'
);

-- ---------------------------------------------------------------------------
-- Sam is already in a household and can't join a second one
-- ---------------------------------------------------------------------------
select pg_temp.act_as('55555555-5555-5555-5555-555555555555');
select throws_like(
  $$ select public.join_household(current_setting('test.multi'), 'Sam') $$,
  '%already in a household%',
  'someone already in a household cannot join another'
);
select throws_ok(
  $$ select public.create_household_invite(current_setting('test.hid')::uuid) $$,
  '42501', null,
  'an outsider cannot create invites for someone else''s household'
);

-- ---------------------------------------------------------------------------
-- Olive sees uses, revokes an invite, removes a member
-- ---------------------------------------------------------------------------
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select results_eq(
  $$ select use_count from public.household_invites order by max_uses nulls last $$,
  $$ values (1), (2) $$,
  'the owner sees how many times each invite was used'
);
select lives_ok(
  $$ delete from public.household_invites where code = current_setting('test.multi') $$,
  'the owner can revoke an invite'
);
select lives_ok(
  $$ delete from public.household_members where user_id = '44444444-4444-4444-4444-444444444444' $$,
  'the owner can remove a member'
);

-- Mo (a plain member) can't remove Dee, but can leave
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
delete from public.household_members where user_id = '33333333-3333-3333-3333-333333333333';
delete from public.household_members where user_id = '22222222-2222-2222-2222-222222222222';

-- Eve, removed, now finds the revoked link gone
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select is_empty(
  $$ select * from public.pets $$,
  'a removed member no longer sees the household''s pets'
);
select throws_like(
  $$ select public.join_household(current_setting('test.multi'), 'Eve') $$,
  '%isn''t valid%',
  'a revoked invite cannot be used'
);

reset role;
select results_eq(
  $$ select display_name from public.household_members
     where household_id = current_setting('test.hid')::uuid order by display_name $$,
  $$ values ('Dee'), ('Olive') $$,
  'Eve was removed and Mo left; a plain member could not remove Dee'
);

-- An expired invite can't be used
update public.household_invites
  set created_at = now() - interval '10 days', expires_at = now() - interval '1 day'
  where code = current_setting('test.single');
insert into public.household_invites (household_id, code, created_by, created_at, expires_at)
values (current_setting('test.hid')::uuid, 'expired-code', '11111111-1111-1111-1111-111111111111',
        now() - interval '10 days', now() - interval '1 second');

set local role authenticated;
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select results_eq(
  $$ select status from public.get_household_invite('expired-code') $$,
  $$ values ('expired') $$,
  'an expired invite shows as expired'
);
select throws_like(
  $$ select public.join_household('expired-code', 'Eve') $$,
  '%expired%',
  'an expired invite cannot be used'
);

-- Signed-out visitors can't use the functions at all
reset role;
set local role anon;
select throws_ok(
  $$ select * from public.get_household_invite('expired-code') $$,
  '42501', null,
  'signed-out visitors cannot look up invites'
);
select throws_ok(
  $$ select public.join_household('expired-code', 'Anon') $$,
  '42501', null,
  'signed-out visitors cannot join'
);

reset role;
select * from finish();
rollback;
