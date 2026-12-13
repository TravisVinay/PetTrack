---
id: "028"
title: Pet photo gallery
week: 5
status: todo
depends: ["006"]
---

## Goal
Let people upload and browse several photos of each pet over time, not just the one profile
photo. Requested in user testing (018).

## Steps
- Migration: `pet_photos` table (id, household_id, pet_id, storage path, taken/uploaded at,
  uploaded_by, optional caption) with RLS scoped to the household. Reuse the private
  `pet-photos` bucket under `<household_id>/<pet_id>/` so the existing storage policies apply
  (extend `supabase/tests/database/storage.test.sql` if they need changes)
- Pet detail page: a photo grid, newest first, with an "Add photos" button (several at once,
  camera or library). Reuse `resizeImage.ts` before upload
- Tap a photo to view it full screen; from there, delete it or set it as the profile photo
- Signed links as for profile photos; load thumbnails lazily so a long gallery stays fast
- Deleting a pet also removes its gallery files (best-effort, as with the profile photo)
- Unit-test any pure logic (ordering, choosing the profile photo); page tests with the fake API
- Check at phone width; **You:** try uploading several photos from your phone

## Done when
- [ ] On a phone, a person can add several photos to a pet, browse them, delete one, and set one as the profile photo
- [ ] Another household member sees the same photos; other households can't
