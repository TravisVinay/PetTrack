# Data Model

The database is Postgres on Supabase. The schema lives in
[`supabase/migrations/`](../supabase/migrations) and its security tests in
[`supabase/tests/database/`](../supabase/tests/database).

## The one rule

Everything belongs to a **household**, and a signed-in user can only see or change rows
for households they are a member of. Signed-out visitors can't read any table.

To keep that rule easy to check, **every table carries a `household_id`** and every
row-level-security (RLS) policy is the same question: "is the current user a member of this
row's household?"

## Tables

```
households ──< household_members >── auth.users
    │
    └──< pets ──< care_logs
              ──< medications ──< medication_doses
              ──< appointments
              ──< weights
              ──< pet_photos
              ──< symptom_checks
```

| Table | What a row is | Main columns |
|---|---|---|
| `households` | A home that shares pets | `name`, `created_by`, `vet_clinic_name`, `vet_clinic_phone`, `vet_clinic_address` |
| `household_members` | A user's membership in a household | `household_id`, `user_id`, `role` (`owner` or `member`), `display_name` |
| `pets` | A pet | `name`, `species`, `breed`, `sex`, `neutered`, `birthday`, `weight_kg`, `photo_path`, `notes`, `feedings`, `quick_logs` |
| `care_logs` | One checked-off feeding or "Walked / Bath / Groomed" tap | `pet_id`, `type`, `label`, `logged_by`, `logged_at`, `note` |
| `medications` | A medication schedule | `pet_id`, `name`, `dose`, `frequency`, `interval_days`, `times_of_day`, `start_date`, `end_date`, `active` |
| `medication_doses` | One dose that was given | `medication_id`, `given_by`, `given_at`, `note` |
| `appointments` | A vet visit | `pet_id`, `starts_at`, `clinic`, `reason`, `notes` |
| `weights` | A weight measurement | `pet_id`, `weight_kg`, `measured_at` |
| `pet_photos` | A photo in a pet's gallery | `pet_id`, `path`, `uploaded_by`, `created_at` |
| `symptom_checks` | A saved "something is wrong" check | `pet_id`, `input`, `red_flags`, `result`, `urgency`, `created_by`, `created_at` |

All ids are UUIDs. Deleting a household deletes everything in it; deleting a pet deletes its
logs, medications, appointments, weights, gallery photos and symptom checks.

### Allowed values

- `pets.species`: `dog`, `cat`, `bird`, `rabbit`, `small_mammal`, `reptile`, `fish`, `other`
- `pets.sex`: `male`, `female`, `unknown`
- `care_logs.type`: `fed`, `walked`, `bath`, `groomed`, `other`
- `medications.frequency`: `daily`, `every_n_days`, `weekly`, `as_needed`
  - "Twice daily" is `daily` with two entries in `times_of_day`.
  - `interval_days` is required for `every_n_days` and must be empty otherwise.
- `symptom_checks.urgency`: `emergency`, `vet_24h`, `call_vet`, `monitor`

### Notes on specific columns

- `pets.weight_kg` is the current weight shown on the profile; `weights` holds the history
  for the chart. Weights are stored in kilograms; the app shows and accepts pounds and
  converts (`lbToKg` / `kgToLb` in `src/features/pets/petForm.ts`).
- `pets.photo_path` is a path inside the private `pet-photos` Storage bucket, not a URL.
  Files are stored as `<household_id>/<pet_id>/<file>.jpg`, and storage policies allow only
  members of that household to read or write them. The app shows photos through signed
  links that expire after an hour.
- `pet_photos.path` points into the same bucket, under `<household_id>/<pet_id>/gallery/`; a
  check constraint keeps it inside its own pet's folder. "Set as profile photo" copies the
  file to a new `pets.photo_path`, so the gallery and the profile never share a file.
- `pets.feedings` is the pet's daily feeding checklist, a list of names the household
  chooses (e.g. `Breakfast`, `Dinner`, `Has kibble`; at most 8). Checking an item off
  creates a `care_logs` row with `type = 'fed'` and `label` set to the item's name. An item
  counts as done today if such a log exists since local midnight, so the list resets each
  day. An empty list means the pet gets a single plain "Fed" button (`label` is null).
- `pets.quick_logs` lists which of the `walked`, `bath`, `groomed` buttons the pet shows.
  Defaults by species are in `src/features/logs/careRoutine.ts` (cats: no Walked or
  Groomed).
- `last_care_logs` is a read-only view giving the most recent log of each type per pet
  (`pet_id`, `household_id`, `type`, `logged_at`, `logged_by`). Today uses it for "last
  bath 12 days ago". It runs with the caller's permissions, so the `care_logs` row-level
  security applies to it.
- `symptom_checks.result` holds the guided triage's answer (task 019). It is empty when the
  red-flag check alone decided the outcome.
- Who did something (`logged_by`, `given_by`, `created_by`) is a user id. Show the name by
  looking up that user's `display_name` in `household_members`.

## How access is enforced

1. **Membership check.** `private.is_household_member(household_id)` is used by every
   policy. It lives in a `private` schema, which the API does not expose.
2. **`household_id` is never trusted from the app.** On pet-related tables a trigger copies
   it from the pet (or, for doses, from the medication) on every insert and update. A
   composite foreign key then guarantees the two can never disagree. If the user can't see
   the pet, the lookup finds nothing and the insert is rejected. The generated TypeScript
   types still ask for `household_id` on inserts, so the app passes the current household's
   id; the database overwrites it either way.
3. **Households are created only by `create_household(household_name, member_display_name)`.**
   It creates the household and the caller's `owner` membership together. The app calls it
   with `supabase.rpc('create_household', ...)`.
4. **Some columns can't be edited at all**, enforced with column-level permissions:
   - a membership's `role` and `user_id` (only `display_name` can change)
   - who logged a care log or gave a dose
   - which household a pet belongs to
5. **Saved symptom checks can't be edited**, only added or deleted, so a stored urgency can
   never be lowered afterwards.

### Who can do what

| Table | Read | Add | Edit | Delete |
|---|---|---|---|---|
| `households` | members | `create_household()` only | members | owner |
| `household_members` | members | not from the app yet (invites, task 014) | own `display_name` | owner removes others; members can leave |
| `pets` and everything under them | members | members | members | members |
| `symptom_checks` | members | members | nobody | members |
| `pet_photos` | members | members, as themselves | nobody | members |

## Working with the database

Local development uses the Supabase CLI, which runs Postgres in Docker (Docker Desktop must
be running).

| Command | What it does |
|---|---|
| `npm run db:start` | Start the local Supabase stack and apply migrations |
| `npm run db:reset` | Rebuild the local database from the migrations |
| `npm run db:test` | Run the RLS tests in `supabase/tests/database/` |
| `npm run db:types` | Regenerate `src/lib/database.types.ts` from the local database |
| `npm run db:stop` | Stop the local stack |

To change the schema, add a new file with `npx supabase migration new <name>`; don't edit a
migration that has already been applied to the hosted project. After any change, run
`db:reset`, `db:test` and `db:types`.

Applying migrations to the hosted project is `npx supabase db push --remote`, after
`npx supabase login` and `npx supabase link`.

## Not in the schema yet

- Invites (task 014) will add an invites table and a "join household" function.
- Realtime is switched on per table in task 009.
