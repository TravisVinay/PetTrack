---
id: "028"
title: Pet photo gallery
week: 5
status: done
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
- [x] On a phone, a person can add several photos to a pet, browse them, delete one, and set one as the profile photo
- [x] Another household member sees the same photos; other households can't

## Notes
- Migration `20261213000000_pet_photo_gallery.sql`: `pet_photos` (household RLS, insert only
  as yourself, no updates; check constraint keeps `path` under
  `<household_id>/<pet_id>/gallery/`; realtime broadcast trigger). Existing `pet-photos`
  storage policies cover the files unchanged. Applied locally and to the hosted project
  (`db push --remote` also applied task 026's pending push migration).
- Feature code in `src/features/photos/`: `photosApi.ts`, pure logic in `gallery.ts`
  (tested), `PhotoGallery` on the pet page (grid of 9, then "Show all"), and
  `PhotoViewerPage` at `/pets/:petId/photos/:photoId`, outside AppLayout so it's full screen.
- "Set as profile photo" copies the file to a new `pets.photo_path`, so the profile and the
  gallery never share a file and deleting either can't break the other.
- Up to 20 photos per pick, uploaded one at a time with progress; partial failures are
  counted and the rest kept. Signed links are cached per file (reused with 15+ minutes
  left) so the gallery's live-sync reloads don't re-download photos.
- Deleting a pet reads its gallery paths first and removes the files best-effort.
- Checked: unit and page tests, pgTAP `pet_photos.test.sql`, and the real Storage calls
  (upload, signed links, copy, cross-household denial) against the local stack.
- Not done: captions (column left out until there's a UI for it); no thumbnails, since
  image transformations are a paid Supabase feature, so the grid lazy-loads the resized
  1024 px images.
- Local setup: Windows had reserved ports 54309-54408 (Hyper-V/WinNAT); fixed with an
  administered exclusion for 54320-54329.
