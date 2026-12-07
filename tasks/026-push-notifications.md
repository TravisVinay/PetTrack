---
id: "026"
title: Push notifications for reminders (stretch)
week: 5
status: done
depends: ["022"]
---

## Goal
Send the reminders from task 022 as phone notifications, so a due dose or tomorrow's vet
visit reaches people who don't have the app open. Each person opts in on each device.

## Steps
- **You:** generate a VAPID key pair (`npx web-push generate-vapid-keys`) and add both keys
  and a contact `mailto:` as Supabase Edge Function secrets (`VAPID_PUBLIC_KEY`,
  `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`). Don't paste the private key into chat or any file.
- Migration: a `push_subscriptions` table (user, household, endpoint, keys, created_at) and a
  `push_sent` table (subscription, reminder key, sent_at) so the same reminder isn't sent
  twice. RLS: people see and delete only their own subscriptions in their household.
- Service worker: handle `push` (show the notification) and `notificationclick` (open or focus
  the app at the reminder's link). This may mean switching vite-plugin-pwa to `injectManifest`
  or adding an imported push script.
- Get the public key to the browser from a small Edge Function, so the frontend env vars stay
  limited to the Supabase URL and anon key.
- Settings: a "Notifications on this device" switch that asks permission, subscribes and
  saves the subscription. Show clear states: on, off, blocked in browser settings,
  unsupported. On iPhone, explain that the app must be added to the Home Screen first.
- Scheduled Edge Function (pg_cron, every 10 minutes): work out each household's reminders
  with the same pure logic as `reminders.ts` (move it into shared code if needed), send the
  ones not yet in `push_sent`, and delete subscriptions the push service reports as gone
  (404/410).
- Notification text is short and contains no more than the pet's name and the reminder
  (e.g. "Rex: heartworm pill due now").
- Unit-test the "what to send" selection (new reminders only, nothing twice, gone
  subscriptions removed).
- **You:** turn notifications on on your phone, using the Home Screen app on iPhone, and
  confirm that a due dose shows up and that tapping it opens the right screen.

## Done when
- [x] A person can turn notifications on or off per device from Settings
- [ ] Due doses and next-day vet visits arrive as notifications, once each
- [ ] Tapping a notification opens the matching screen in the app
- [x] Subscriptions are protected by household RLS, and expired ones are cleaned up
- [x] No secrets in the repo or in `VITE_*` vars; tests, lint and build pass
- [ ] Checked on a real phone

## Notes
- Setup, how it works, and how to check it: `docs/PUSH_NOTIFICATIONS.md`.
- **Not live yet:** the **You:** setup (VAPID keys, cron secret, `db push --remote`, function
  deploy, two Vault entries) hasn't been done. The three unticked items above need that and
  a real phone. Locally the sender planned and encrypted a due dose; actual delivery, tapping
  through, and the 404/410 cleanup are unverified.
- Time zones: each device saves its zone; the sender moves timestamps to that zone's wall
  clock (`src/lib/zonedTime.ts`) and runs the same `reminders()` code as Today
  (`src/features/reminders/pushPlan.ts`, unit-tested). Reminders now carry `at`.
- What's pushed: doses within an hour of being due (so a newly added device isn't flooded),
  vet visits once between 8 AM and 9 PM local, no bath reminders.
- Dedupe: `push_sent` is claimed before sending and released if the send fails, so overlapping
  runs can't double-send and failures retry. Rows older than 3 days are pruned.
- `push_subscriptions` has a composite FK to `household_members`, so leaving a household
  removes that person's devices; signing out also turns the device off. `push_sent` has RLS
  on with no policies (server only). pgTAP tests in `supabase/tests/database/push.test.sql`.
- The VAPID public key comes from the `vapid-public-key` function, keeping `VITE_*` vars to
  the Supabase URL and anon key. `send-reminders` has `verify_jwt = false` and checks an
  `x-cron-secret` header instead.
- The Edge Function imports the reminder code from `src/` (works with `functions serve`);
  if the hosted deploy refuses files outside `supabase/functions`, move the shared code
  into `supabase/functions/_shared`.
- Uses web-push 3.6.7 (4.0.0 is new and untried). Push handlers live in `public/push-sw.js`,
  loaded via workbox `importScripts`; no service worker in `npm run dev`.
