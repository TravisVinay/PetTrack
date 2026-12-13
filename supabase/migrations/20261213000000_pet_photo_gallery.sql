-- Pet photo gallery (task 028): several photos per pet, besides the profile photo.
-- Files live in the existing private 'pet-photos' bucket under
-- <household_id>/<pet_id>/gallery/<file>, so the storage rules from
-- 20261116000000_pet_photos_storage.sql already limit them to the household.
-- "Set as profile photo" copies the file, so the gallery and pets.photo_path never
-- share a file and deleting one can't break the other.

create table public.pet_photos (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  path text not null unique,
  uploaded_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (pet_id, household_id) references public.pets (id, household_id) on delete cascade,
  -- A row can only point at a file in its own pet's folder.
  constraint pet_photos_path_in_pet_folder
    check (path like household_id::text || '/' || pet_id::text || '/gallery/%')
);
create index pet_photos_pet_created_at_idx on public.pet_photos (pet_id, created_at desc);
create index pet_photos_household_id_idx on public.pet_photos (household_id);

-- household_id comes from the pet, never from the client (see the initial schema).
create trigger set_household before insert or update on public.pet_photos
  for each row execute function private.set_household_from_pet();

-- Photos are added and removed, never edited.
revoke all on table public.pet_photos from anon, authenticated;
grant select, insert, delete on public.pet_photos to authenticated;

alter table public.pet_photos enable row level security;

create policy "members can view pet photos" on public.pet_photos
  for select to authenticated
  using (private.is_household_member(household_id));
create policy "members can add pet photos as themselves" on public.pet_photos
  for insert to authenticated
  with check (
    private.is_household_member(household_id)
    and uploaded_by = (select auth.uid())
  );
create policy "members can delete pet photos" on public.pet_photos
  for delete to authenticated
  using (private.is_household_member(household_id));

-- Live sync: other members' galleries reload when a photo is added or removed.
create trigger pet_photos_broadcast
  after insert or delete on public.pet_photos
  for each row execute function private.broadcast_household_change();
