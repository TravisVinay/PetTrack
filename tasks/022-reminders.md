---
id: "022"
title: Reminders (stretch)
week: 5
status: done
depends: ["012","013"]
---

## Goal
Nudges for meds due, tomorrow's appointment, and "no bath in 30 days".

## Steps
- Start with in-app reminders on Today; add web push notifications if time allows

## Done when
- [x] Due meds and next-day appointments surface as reminders

## Notes
- In-app reminders at the top of Today, from a pure function
  (`src/features/reminders/reminders.ts`, unit-tested):
  - doses: overdue ("now") and due within the next hour ("soon")
  - vet visits later today ("now") or tomorrow ("soon")
  - "no bath in N days" from 30 days, only for pets with Bath in their routine and only once
    a bath has been logged (nothing to count from otherwise)
- Each reminder links somewhere: doses to the Medications list (`#today-meds`), visits to the
  appointment, baths to the pet. Nothing is shown when there are no reminders.
- Today now loads medications and appointments once (`useHouseholdMedications`,
  `useAppointments`) and passes them to Reminders, TodayMedications and NextAppointment.
- Deferred: web push notifications (service-worker push, scheduled Edge Function, VAPID keys
  as Supabase secrets; iPhone needs the app on the Home Screen).
