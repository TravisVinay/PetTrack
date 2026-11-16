-- PetTrack initial schema.
-- Everything belongs to a household. Every table has row-level security (RLS) and
-- carries a household_id, so each policy is the same simple membership check.
-- See docs/DATA_MODEL.md.

-- ---------------------------------------------------------------------------
-- Private schema: helper functions that are not reachable through the API
-- ---------------------------------------------------------------------------
create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_by uuid references auth.users (id) on delete set null,
  vet_clinic_name text,
  vet_clinic_phone text,
  vet_clinic_address text,
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_user_id_idx on public.household_members (user_id);

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  species text not null
    check (species in ('dog', 'cat', 'bird', 'rabbit', 'small_mammal', 'reptile', 'fish', 'other')),
  breed text,
  sex text not null default 'unknown' check (sex in ('male', 'female', 'unknown')),
  neutered boolean,
  birthday date,
  weight_kg numeric(6, 2) check (weight_kg > 0),
  photo_path text,
  notes text,
  created_at timestamptz not null default now(),
  -- lets child tables use a composite foreign key, which guarantees that a
  -- child row's household_id always matches its pet's household
  unique (id, household_id)
);
create index pets_household_id_idx on public.pets (household_id);

create table public.care_logs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  type text not null check (type in ('fed', 'walked', 'bath', 'groomed', 'other')),
  logged_by uuid default auth.uid() references auth.users (id) on delete set null,
  logged_at timestamptz not null default now(),
  note text,
  foreign key (pet_id, household_id) references public.pets (id, household_id) on delete cascade
);
create index care_logs_household_logged_at_idx on public.care_logs (household_id, logged_at desc);
create index care_logs_pet_logged_at_idx on public.care_logs (pet_id, logged_at desc);

create table public.medications (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  dose text,
  -- "twice daily" is frequency 'daily' with two entries in times_of_day
  frequency text not null default 'daily'
    check (frequency in ('daily', 'every_n_days', 'weekly', 'as_needed')),
  interval_days integer check (interval_days > 0),
  times_of_day time[] not null default '{}',
  start_date date not null default current_date,
  end_date date,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  check ((frequency = 'every_n_days') = (interval_days is not null)),
  unique (id, household_id),
  foreign key (pet_id, household_id) references public.pets (id, household_id) on delete cascade
);
create index medications_pet_id_idx on public.medications (pet_id);
create index medications_household_id_idx on public.medications (household_id);

create table public.medication_doses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  medication_id uuid not null,
  given_by uuid default auth.uid() references auth.users (id) on delete set null,
  given_at timestamptz not null default now(),
  note text,
  foreign key (medication_id, household_id)
    references public.medications (id, household_id) on delete cascade
);
create index medication_doses_medication_given_at_idx
  on public.medication_doses (medication_id, given_at desc);
create index medication_doses_household_given_at_idx
  on public.medication_doses (household_id, given_at desc);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  starts_at timestamptz not null,
  clinic text,
  reason text,
  notes text,
  created_at timestamptz not null default now(),
  foreign key (pet_id, household_id) references public.pets (id, household_id) on delete cascade
);
create index appointments_household_starts_at_idx on public.appointments (household_id, starts_at);
create index appointments_pet_id_idx on public.appointments (pet_id);

create table public.weights (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  weight_kg numeric(6, 2) not null check (weight_kg > 0),
  measured_at timestamptz not null default now(),
  foreign key (pet_id, household_id) references public.pets (id, household_id) on delete cascade
);
create index weights_pet_measured_at_idx on public.weights (pet_id, measured_at desc);
create index weights_household_id_idx on public.weights (household_id);

create table public.symptom_checks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  input jsonb not null,
  red_flags text[] not null default '{}',
  -- null when the red-flag check alone decided the outcome or the AI call failed
  result jsonb,
  urgency text not null check (urgency in ('emergency', 'vet_24h', 'call_vet', 'monitor')),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (pet_id, household_id) references public.pets (id, household_id) on delete cascade
);
create index symptom_checks_pet_created_at_idx on public.symptom_checks (pet_id, created_at desc);
create index symptom_checks_household_id_idx on public.symptom_checks (household_id);

-- ---------------------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------------------

-- SECURITY DEFINER so the policies on household_members can ask "is this user a
-- member?" without recursing into those same policies.
create function private.is_household_member(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members m
    where m.household_id = hid
      and m.user_id = (select auth.uid())
  );
$$;

create function private.is_household_owner(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members m
    where m.household_id = hid
      and m.user_id = (select auth.uid())
      and m.role = 'owner'
  );
$$;

revoke execute on function private.is_household_member(uuid) from public;
revoke execute on function private.is_household_owner(uuid) from public;
grant execute on function private.is_household_member(uuid) to authenticated;
grant execute on function private.is_household_owner(uuid) to authenticated;

-- household_id on child rows is always copied from the parent, never trusted from
-- the client. These run as the calling user, so if RLS hides the parent the lookup
-- finds nothing, household_id stays empty and the insert policy rejects the row.
create function private.set_household_from_pet()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.household_id := (select p.household_id from public.pets p where p.id = new.pet_id);
  return new;
end;
$$;

create function private.set_household_from_medication()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.household_id :=
    (select m.household_id from public.medications m where m.id = new.medication_id);
  return new;
end;
$$;

create trigger set_household before insert or update on public.care_logs
  for each row execute function private.set_household_from_pet();
create trigger set_household before insert or update on public.medications
  for each row execute function private.set_household_from_pet();
create trigger set_household before insert or update on public.appointments
  for each row execute function private.set_household_from_pet();
create trigger set_household before insert or update on public.weights
  for each row execute function private.set_household_from_pet();
create trigger set_household before insert or update on public.symptom_checks
  for each row execute function private.set_household_from_pet();
create trigger set_household before insert or update on public.medication_doses
  for each row execute function private.set_household_from_medication();

-- The only way to create a household: makes the household and the caller's owner
-- membership in one transaction.
create function public.create_household(household_name text, member_display_name text)
returns public.households
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  h public.households;
begin
  if uid is null then
    raise exception 'You must be signed in to create a household' using errcode = '28000';
  end if;

  insert into public.households (name, created_by)
  values (btrim(household_name), uid)
  returning * into h;

  insert into public.household_members (household_id, user_id, role, display_name)
  values (h.id, uid, 'owner', btrim(member_display_name));

  return h;
end;
$$;

revoke execute on function public.create_household(text, text) from public, anon;
grant execute on function public.create_household(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges: start from nothing, then grant only what the app needs.
-- Signed-out visitors (anon) get no access to any table.
-- ---------------------------------------------------------------------------
revoke all on table
  public.households,
  public.household_members,
  public.pets,
  public.care_logs,
  public.medications,
  public.medication_doses,
  public.appointments,
  public.weights,
  public.symptom_checks
from anon, authenticated;

-- households: created only through create_household(); created_by can't be changed
grant select, delete on public.households to authenticated;
grant update (name, vet_clinic_name, vet_clinic_phone, vet_clinic_address)
  on public.households to authenticated;

-- household_members: joining happens through functions (invites, task 014);
-- a member can only edit their own display name, never their role
grant select, delete on public.household_members to authenticated;
grant update (display_name) on public.household_members to authenticated;

-- pets: a pet can't be moved to another household
grant select, insert, delete on public.pets to authenticated;
grant update (name, species, breed, sex, neutered, birthday, weight_kg, photo_path, notes)
  on public.pets to authenticated;

-- care_logs / medication_doses: who did it can't be edited afterwards
grant select, insert, delete on public.care_logs to authenticated;
grant update (type, logged_at, note) on public.care_logs to authenticated;

grant select, insert, delete on public.medication_doses to authenticated;
grant update (given_at, note) on public.medication_doses to authenticated;

grant select, insert, delete on public.medications to authenticated;
grant update (name, dose, frequency, interval_days, times_of_day, start_date, end_date, active, notes)
  on public.medications to authenticated;

grant select, insert, delete on public.appointments to authenticated;
grant update (starts_at, clinic, reason, notes) on public.appointments to authenticated;

grant select, insert, delete on public.weights to authenticated;
grant update (weight_kg, measured_at) on public.weights to authenticated;

-- symptom_checks: a saved check is a record and is never edited, so a stored
-- urgency can't be lowered later
grant select, insert, delete on public.symptom_checks to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.pets enable row level security;
alter table public.care_logs enable row level security;
alter table public.medications enable row level security;
alter table public.medication_doses enable row level security;
alter table public.appointments enable row level security;
alter table public.weights enable row level security;
alter table public.symptom_checks enable row level security;

-- households
create policy "members can view their household" on public.households
  for select to authenticated
  using (private.is_household_member(id));
create policy "members can update their household" on public.households
  for update to authenticated
  using (private.is_household_member(id))
  with check (private.is_household_member(id));
create policy "owners can delete their household" on public.households
  for delete to authenticated
  using (private.is_household_owner(id));

-- household_members
create policy "members can view fellow members" on public.household_members
  for select to authenticated
  using (private.is_household_member(household_id));
create policy "members can update their own membership" on public.household_members
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "owners can remove others, members can leave" on public.household_members
  for delete to authenticated
  using (
    (private.is_household_owner(household_id) and user_id <> (select auth.uid()))
    or (user_id = (select auth.uid()) and role <> 'owner')
  );

-- pets
create policy "members can view pets" on public.pets
  for select to authenticated
  using (private.is_household_member(household_id));
create policy "members can add pets" on public.pets
  for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "members can update pets" on public.pets
  for update to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));
create policy "members can delete pets" on public.pets
  for delete to authenticated
  using (private.is_household_member(household_id));

-- care_logs
create policy "members can view care logs" on public.care_logs
  for select to authenticated
  using (private.is_household_member(household_id));
create policy "members can add care logs as themselves" on public.care_logs
  for insert to authenticated
  with check (private.is_household_member(household_id) and logged_by = (select auth.uid()));
create policy "members can update care logs" on public.care_logs
  for update to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));
create policy "members can delete care logs" on public.care_logs
  for delete to authenticated
  using (private.is_household_member(household_id));

-- medications
create policy "members can view medications" on public.medications
  for select to authenticated
  using (private.is_household_member(household_id));
create policy "members can add medications" on public.medications
  for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "members can update medications" on public.medications
  for update to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));
create policy "members can delete medications" on public.medications
  for delete to authenticated
  using (private.is_household_member(household_id));

-- medication_doses
create policy "members can view doses" on public.medication_doses
  for select to authenticated
  using (private.is_household_member(household_id));
create policy "members can add doses as themselves" on public.medication_doses
  for insert to authenticated
  with check (private.is_household_member(household_id) and given_by = (select auth.uid()));
create policy "members can update doses" on public.medication_doses
  for update to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));
create policy "members can delete doses" on public.medication_doses
  for delete to authenticated
  using (private.is_household_member(household_id));

-- appointments
create policy "members can view appointments" on public.appointments
  for select to authenticated
  using (private.is_household_member(household_id));
create policy "members can add appointments" on public.appointments
  for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "members can update appointments" on public.appointments
  for update to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));
create policy "members can delete appointments" on public.appointments
  for delete to authenticated
  using (private.is_household_member(household_id));

-- weights
create policy "members can view weights" on public.weights
  for select to authenticated
  using (private.is_household_member(household_id));
create policy "members can add weights" on public.weights
  for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "members can update weights" on public.weights
  for update to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));
create policy "members can delete weights" on public.weights
  for delete to authenticated
  using (private.is_household_member(household_id));

-- symptom_checks (no update policy: saved checks are never edited)
create policy "members can view symptom checks" on public.symptom_checks
  for select to authenticated
  using (private.is_household_member(household_id));
create policy "members can add symptom checks as themselves" on public.symptom_checks
  for insert to authenticated
  with check (private.is_household_member(household_id) and created_by = (select auth.uid()));
create policy "members can delete symptom checks" on public.symptom_checks
  for delete to authenticated
  using (private.is_household_member(household_id));
