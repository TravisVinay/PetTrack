---
id: "003"
title: Design the data model and migrations
week: 1
status: done
depends: ["002"]
---

## Goal
Database tables with row-level security so people only see their own household's data.

## Tables (starting point; adjust as needed)
- `households` (id, name, created_by, vet clinic name/phone/address)
- `household_members` (household_id, user_id, role: owner|member, display_name)
- `pets` (id, household_id, name, species, breed, sex, birthday, weight_kg, photo_url, notes)
- `care_logs` (id, pet_id, type: fed|walked|bath|groomed|other, logged_by, logged_at, note)
- `medications` (id, pet_id, name, dose, frequency, times_of_day, start_date, end_date, active)
- `medication_doses` (id, medication_id, given_by, given_at)
- `appointments` (id, pet_id, starts_at, clinic, reason, notes)
- `weights` (id, pet_id, weight_kg, measured_at)
- `symptom_checks` (id, pet_id, input jsonb, red_flags text[], result jsonb, urgency, created_by, created_at)

## Steps
- Write migrations in `supabase/migrations/`
- RLS policies: members can read/write rows for their household only
- Generate TypeScript types (`supabase gen types`)
- Document the schema in `docs/DATA_MODEL.md`

## Done when
- [x] Migrations apply cleanly; a user in household A cannot read household B's pets (test it)

## Notes
- Verified on the local Supabase stack only: `supabase db reset` applies the migration to a
  fresh database and `npm run db:test` passes 36 pgTAP checks in
  `supabase/tests/database/rls.test.sql`.
- **Left over: the migration is NOT yet applied to the hosted project.** The CLI isn't linked.
  You: `npx supabase login`, `npx supabase link`, `npx supabase db push --remote`. Needed
  before task 005 (creating a household) can work against the hosted project.
- Every table carries `household_id`; on pet-related tables a trigger copies it from the
  pet/medication and a composite foreign key keeps it consistent. All policies are the same
  `private.is_household_member(household_id)` check.
- Households are created only through the `create_household(household_name,
  member_display_name)` function (task 005 calls it). There is no way to add a second member
  from the app yet; that comes with invites (task 014).
- Column-level permissions stop edits to membership role, who logged/gave something, and a
  pet's household. Saved symptom checks can't be updated at all.
- Changes from the starting list: `pets.photo_path` (not `photo_url`), `pets.neutered`,
  `medications.interval_days` and `notes`, `medication_doses.note`.
- Local database needs Docker Desktop running. Scripts: `db:start`, `db:stop`, `db:reset`,
  `db:test`, `db:types`. `src/lib/database.types.ts` is generated; don't edit by hand.
- Full description in `docs/DATA_MODEL.md`.
