---
id: "013"
title: Vet appointments and clinic info
week: 3
status: done
depends: ["010"]
---

## Goal
See upcoming and past vet visits; save the household's vet clinic.

## Steps
- Add/edit appointments (date/time, clinic, reason, notes); upcoming vs past lists
- Save the household's clinic (name, phone, address); the emergency screen uses it later
- Next appointment shown on Today

## Done when
- [x] Appointments show in the right order; clinic phone is a tap-to-call link

## Notes
- Health page: vet clinic card (edited in place by any member) and appointments split into
  Upcoming (soonest first) and Past (latest first, 5 shown then "Show all"). A visit stays
  upcoming until 2 h after it starts (`VISIT_LENGTH_MS`). Logic in
  `src/features/appointments/appointments.ts` and `src/features/clinic/clinic.ts`, unit-tested.
- Clinic phone becomes a `tel:` link via `telHref()` (digits, optional leading `+`, 3–15
  digits); the form rejects anything it can't dial. Address links to a maps search.
  `CallClinicLink` and `getClinic()` are ready for the emergency screen (016).
- Form: pet, date, time, reason, clinic (prefilled from the household clinic), notes; past
  dates allowed for logging old visits. The pet can't be changed after saving (the column
  isn't in the update grant). Pet pages link to `/health/appointments/new?pet=<id>`.
- Today's old "coming soon" box is now "Next vet visit" with the call button.
- Live sync: migration `20261129010000_appointments_realtime.sql` (tested in
  `realtime.test.sql`, pushed to hosted). Clinic edits are not live: the broadcast function
  reads `household_id`, which `households` doesn't have; other members see changes on next
  load.
- Not done: a per-pet appointment list on the pet page; reminders before a visit (task 022).
