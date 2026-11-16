---
id: "008"
title: Today view
week: 2
status: done
depends: ["007"]
---

## Goal
The home screen answers "what's been done and what's left today?"

## Steps
- Per pet: today's logs ("Breakfast done by Sam at 8:02"), last bath ("12 days ago")
- Placeholder slots for meds due and upcoming appointments (filled in week 3)
- Daily expectations per pet (e.g. fed 2x/day) so unfinished items show as "not yet"

Already done in task 007: the per-pet feeding checklist on Today shows who did each item and
when, and what is not yet done (daily expectations = `pets.feedings`). Remaining here: last
bath / last walk "N days ago", and the meds and appointments placeholders.

## Done when
- [x] Today view is correct after logging, and readable at a glance on a phone

## Notes
- Today shows the date, a summary line ("2 of 5 feedings done today"), a per-pet badge
  ("1 left" / "All fed"), and on each Walked / Bath / Groomed button either today's time or
  when it was last done ("12 days ago", "Not yet").
- "Last done" comes from the `last_care_logs` view (migration
  `20261118000000_last_care_logs.sql`, applied locally and to the hosted project). It uses
  `security_invoker`, so the `care_logs` row-level security applies; tested in
  `rls.test.sql`.
- Pure logic with tests in `src/features/logs/careRoutine.ts`: `lastDoneText`,
  `feedingProgress`, `progressText`. Page behaviour in `src/features/today/today.test.tsx`.
- Daily expectations are the per-pet feeding schedule from task 007; there is no separate
  "fed 2x/day" count.
- Medications and Appointments are placeholder boxes (`ComingSoon` in `TodayPage.tsx`).
  Tasks 012 and 013 replace them.
- "Readable at a glance on a phone" was judged by the user in the browser; the tests only
  cover that the content is correct.
- Not included: Today does not refresh by itself at midnight or when another member logs
  something; live updates are task 009.
