---
id: "012"
title: Mark doses given and show them on Today
week: 3
status: done
depends: ["011"]
---

## Goal
Giving meds becomes part of the daily routine.

## Steps
- "Given" button logs who + when; overdue doses highlighted
- Today view shows meds due today and their status

## Done when
- [x] Marking a dose given updates Today for every household member

## Notes
- Today lists each active, scheduled med that has a dose today (or one still owed from
  yesterday), overdue first. Each dose time is its own line: given (by whom, at what time),
  due, later, missed or overdue (amber). "As needed" meds aren't on Today.
- The **Given** button sits on the line of the dose that's owed and names it ("Mark Rex's
  Apoquel 8:00 PM dose given"), so an extra tap can't silently log the next dose. Undo shows
  for 6 s (`UNDO_MS`). `given_by` / `given_at` / `household_id` are filled by the database.
- `todaysDoses()` (`schedule.ts`, unit-tested) shares the dose-matching walk with
  `nextDoseDue`, so Today and the pet page always agree.
- Doses stamped up to 2 min after the phone's clock still count (`CLOCK_SKEW_MS`); the server
  stamps `given_at`, and without this a phone running behind would show "Overdue" right
  after Given.
- Live sync: migration `20261129000000_medications_realtime.sql` attaches
  `private.broadcast_household_change()` to `medications` and `medication_doses`; tested in
  `supabase/tests/database/realtime.test.sql`. Today and the pet page's list reload on the
  shared `version`. Pushed to the hosted project.
- Not done: a Given button on the pet page (only Today has one), and editing a dose's time or
  note after the fact (the table allows it; no UI yet). Reminders/notifications are task 022.
