-- Private storage bucket for pet photos.
-- Files are stored as <household_id>/<pet_id>/<file>, and the first folder decides
-- who may touch a file: only members of that household.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pet-photos',
  'pet-photos',
  false,
  5242880, -- 5 MB; the app resizes photos well below this before uploading
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- The household a storage path belongs to, or null if the path doesn't start with
-- a valid household id (so a malformed path is simply denied, not an error).
create function private.storage_path_household(object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(object_name, '/', 1)
      ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(object_name, '/', 1)::uuid
  end;
$$;

revoke execute on function private.storage_path_household(text) from public;
grant execute on function private.storage_path_household(text) to authenticated;

create policy "members can view their household's pet photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'pet-photos'
    and private.is_household_member(private.storage_path_household(name))
  );

create policy "members can upload pet photos to their household" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pet-photos'
    and private.is_household_member(private.storage_path_household(name))
  );

create policy "members can replace their household's pet photos" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'pet-photos'
    and private.is_household_member(private.storage_path_household(name))
  )
  with check (
    bucket_id = 'pet-photos'
    and private.is_household_member(private.storage_path_household(name))
  );

create policy "members can delete their household's pet photos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pet-photos'
    and private.is_household_member(private.storage_path_household(name))
  );
