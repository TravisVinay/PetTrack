---
id: "011"
title: Medication schedules
week: 3
status: done
depends: ["010"]
---

## Goal
Track each pet's medications and when the next dose is due.

## Steps
- Add/edit/stop a medication: name, dose, frequency (daily, twice daily, every N days, weekly), times, start/end
- Pure function `nextDoseDue(medication, doses, now)` with thorough unit tests

## Done when
- [x] Meds list per pet shows "next due" correctly; tests cover each frequency type

## Notes
- "Twice daily" is stored as frequency `daily` with two `times_of_day`; the form offers
  once/twice a day, every N days (2–90), weekly (same weekday as the start date) and as needed.
- `nextDoseDue` (`src/features/medications/schedule.ts`) matches doses to scheduled times in
  order, starting two days of slots back. A missed dose stays overdue until 3/4 of the way to
  the next time; a dose before that cutoff counts as the late one, after it as an early one
  for the next time. Only the latest missed dose is shown, so missed doses don't pile up.
- Fixed while finishing: a late dose (e.g. 1 AM for yesterday's 8 AM) was also counted for
  today once today's time passed. Regression tests added.
- Times are local wall-clock times; weekly/every-N-days keep the same local time across DST.
- "Stop" sets `active = false` (kept for history); delete is separate and asks to confirm.
- Left for task 012: marking doses given and showing meds on Today. Until then every
  scheduled med shows as due/overdue.
