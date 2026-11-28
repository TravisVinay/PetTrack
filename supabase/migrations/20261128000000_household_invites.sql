-- Household invites (task 014).
--
-- An owner creates an invite link: a random code that expires and can be used
-- once or many times. Anyone signed in who has the code can see which household
-- it is for and join it as a member. Codes are made and redeemed only through
-- the functions below; the table itself is visible to owners only.
--
-- A user belongs to one household (the app shows a single household), so
-- joining while already in another one is refused with a clear message.

create extension if not exists pgcrypto with schema extensions;

create table public.household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  code text not null unique,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  -- null means any number of people can use it
  max_uses integer check (max_uses > 0),
  use_count integer not null default 0 check (use_count >= 0),
  check (expires_at > created_at)
);
create index household_invites_household_id_idx on public.household_invites (household_id);

-- Owners can list and revoke (delete) their household's invites. Nothing else
-- is granted: invites are created and used only through the functions below.
revoke all on table public.household_invites from anon, authenticated;
grant select, delete on public.household_invites to authenticated;

alter table public.household_invites enable row level security;

create policy "owners can view their household's invites" on public.household_invites
  for select to authenticated
  using (private.is_household_owner(household_id));
create policy "owners can revoke their household's invites" on public.household_invites
  for delete to authenticated
  using (private.is_household_owner(household_id));

-- ---------------------------------------------------------------------------
-- create_household_invite: owner makes a new link
-- ---------------------------------------------------------------------------
create function public.create_household_invite(
  target_household_id uuid,
  single_use boolean default true,
  valid_days integer default 7
)
returns public.household_invites
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.household_invites;
begin
  if (select auth.uid()) is null then
    raise exception 'You must be signed in to invite people' using errcode = '28000';
  end if;
  if not private.is_household_owner(target_household_id) then
    raise exception 'Only the household owner can invite people' using errcode = '42501';
  end if;
  if valid_days is null or valid_days not between 1 and 30 then
    raise exception 'An invite can last between 1 and 30 days' using errcode = '22023';
  end if;

  -- 12 URL-safe characters (72 random bits): not guessable.
  insert into public.household_invites (household_id, code, expires_at, max_uses)
  values (
    target_household_id,
    translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/', '-_'),
    now() + make_interval(days => valid_days),
    case when single_use then 1 end
  )
  returning * into inv;

  return inv;
end;
$$;

revoke execute on function public.create_household_invite(uuid, boolean, integer) from public, anon;
grant execute on function public.create_household_invite(uuid, boolean, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- get_household_invite: what the join page shows before joining
-- ---------------------------------------------------------------------------
-- Returns no row if the code doesn't exist. Reveals only the household name,
-- who made the invite, and whether it can still be used.
create function public.get_household_invite(invite_code text)
returns table (
  household_name text,
  invited_by text,
  expires_at timestamptz,
  status text  -- 'valid' | 'expired' | 'used_up' | 'already_member'
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    h.name,
    m.display_name,
    i.expires_at,
    case
      when private.is_household_member(i.household_id) then 'already_member'
      when i.expires_at <= now() then 'expired'
      when i.max_uses is not null and i.use_count >= i.max_uses then 'used_up'
      else 'valid'
    end
  from public.household_invites i
  join public.households h on h.id = i.household_id
  left join public.household_members m
    on m.household_id = i.household_id and m.user_id = i.created_by
  where i.code = btrim(invite_code)
    and (select auth.uid()) is not null;
$$;

revoke execute on function public.get_household_invite(text) from public, anon;
grant execute on function public.get_household_invite(text) to authenticated;

-- ---------------------------------------------------------------------------
-- join_household: redeem a code and become a member
-- ---------------------------------------------------------------------------
create function public.join_household(invite_code text, member_display_name text)
returns public.households
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  inv public.household_invites;
  h public.households;
begin
  if uid is null then
    raise exception 'You must be signed in to join a household' using errcode = '28000';
  end if;

  -- Lock the invite so two people can't both take the last use.
  select * into inv
  from public.household_invites
  where code = btrim(invite_code)
  for update;

  if not found then
    raise exception 'This invite link isn''t valid. Ask for a new one.' using errcode = 'P0002';
  end if;

  select * into h from public.households where id = inv.household_id;

  -- Opening the link again after joining is fine: nothing changes.
  if exists (
    select 1 from public.household_members
    where household_id = inv.household_id and user_id = uid
  ) then
    return h;
  end if;

  if inv.expires_at <= now() then
    raise exception 'This invite link has expired. Ask for a new one.' using errcode = 'P0001';
  end if;
  if inv.max_uses is not null and inv.use_count >= inv.max_uses then
    raise exception 'This invite link has already been used. Ask for a new one.'
      using errcode = 'P0001';
  end if;
  if exists (select 1 from public.household_members where user_id = uid) then
    raise exception 'You''re already in a household. Leave it in Settings before joining another.'
      using errcode = 'P0001';
  end if;

  insert into public.household_members (household_id, user_id, role, display_name)
  values (inv.household_id, uid, 'member', btrim(member_display_name));

  update public.household_invites set use_count = use_count + 1 where id = inv.id;

  return h;
end;
$$;

revoke execute on function public.join_household(text, text) from public, anon;
grant execute on function public.join_household(text, text) to authenticated;
