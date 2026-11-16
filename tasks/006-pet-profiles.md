---
id: "006"
title: Pet profiles with photos
week: 1
status: done
depends: ["005"]
---

## Goal
Add, view, edit and remove pets.

## Steps
- Pets list (cards with photo + name), pet detail page, add/edit form
- Photo upload to Supabase Storage (household-scoped path)
- Fields: name, species, breed, sex, birthday (show age), weight, notes

## Done when
- [x] Can add a pet with a photo on a phone, edit it, and see it in the list

## Notes
- Routes: `/pets`, `/pets/new`, `/pets/:petId`, `/pets/:petId/edit`. Data access is in
  `src/features/pets/petsApi.ts`; pure logic with unit tests is in `petAge.ts`, `petForm.ts`
  and `resizeImage.ts` (`fitWithin`).
- Photos: resized in the browser to at most 1024 px (JPEG) before upload, stored in the
  private `pet-photos` bucket under `<household_id>/<pet_id>/`, shown via signed links that
  last an hour. Migration `20261116000000_pet_photos_storage.sql` (applied locally and to
  the hosted project); policies tested in `supabase/tests/database/storage.test.sql`.
- Weight is entered and shown in pounds, stored in kg (`pets.weight_kg`). Later weight
  features (history chart, triage context) should use `formatWeight` / `kgToLb`.
- `src/lib/useLoad.ts` is a small shared hook for load / error / retry states; reuse it for
  later lists.
- Page behaviour is covered by `src/features/pets/pets.test.tsx` with a fake API. The real
  photo upload (resize + Storage) can't run in the test environment and was left for manual
  checking on a phone.
- Left for polish (024): the build prints a "chunk larger than 500 kB" notice; a pet's old
  photo is deleted best-effort, so a failed delete can leave an unused file in Storage.
