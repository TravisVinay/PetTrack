---
id: "007"
title: Quick-log buttons
week: 2
status: done
depends: ["006"]
---

## Goal
One tap to log Fed, Walked, Bath, Groomed (with an optional note).

## Steps
- Buttons on each pet (and on Today); log who + when
- Undo for a few seconds after tapping
- Recent activity list on the pet detail page

## Done when
- [x] Tapping "Fed" creates a log with your name and the time; undo works

## Notes
- Scope grew during review (requested): instead of one "Fed" button, each pet has a
  **feeding schedule** (`pets.feedings`, e.g. Breakfast / Dinner / Has kibble) shown as a
  daily checklist. Checking an item creates a `care_logs` row with `type = 'fed'` and
  `label` = the item; tapping a checked item removes it. The list resets at local midnight.
  A pet with an empty schedule still gets a plain "Fed" button.
- Walked / Bath / Groomed are per-pet switches (`pets.quick_logs`). Species defaults live in
  `src/features/logs/careRoutine.ts`: cats get Bath only. Both settings are edited in the
  pet form's "Daily care" section.
- Migration `20261117000000_pet_care_routine.sql`, applied locally and to the hosted project.
- Code is in `src/features/logs/`: `QuickLogProvider` (logging, Undo bar with optional
  note, 6 s), `PetCareControls` (checklist + buttons), `RecentActivity`, `useCareData`
  (today's logs, member names). Pure logic with tests: `careRoutine.ts`, `careLogs.ts`.
- This already covers part of task 008: who did each item and when, and what is not yet
  done today. Left for 008: "last bath N days ago" and the meds/appointments placeholders.
- Added along the way: `ErrorBoundary` (a crash shows a message, not a blank screen) and
  `src/lib/errorMessage.ts` (Supabase errors are plain objects, so their message was being
  hidden behind fallbacks like "Could not save").
- Lesson: a page that reads new columns breaks against the hosted database until the
  migration is pushed. Push migrations before testing in the browser.
- Not included: back-dating a log, per-item times ("Breakfast at 8 am"), and live updates
  from other members (task 009).
