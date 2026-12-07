# Push notifications (task 026)

Reminders from Today (task 022) can also arrive as phone notifications. Each person turns
them on per device in **Settings → Notifications on this device**.

## What gets sent

| Reminder | When it's pushed |
| --- | --- |
| Medication dose | Once it's due (within an hour of its time), unless someone already gave it |
| Vet visit | Once, the day before or on the day, between 8 AM and 9 PM local time |
| No bath in 30 days | Not pushed; stays on Today |

Each reminder goes to each device at most once. Times are worked out in the time zone the
device reported, using the same code as the Today page.

## How it works

1. **Settings** asks for permission, subscribes with the browser's PushManager using the
   VAPID public key (from the `vapid-public-key` Edge Function) and saves the subscription
   in `push_subscriptions` with the device's time zone. Signing out removes this device.
2. A **pg_cron** job (`send-push-reminders`) calls the `send-reminders` Edge Function every
   10 minutes with a shared secret.
3. **send-reminders** loads the households that have devices, works out what to send with
   `src/features/reminders/pushPlan.ts`, records each one in `push_sent` and sends it with
   web-push. Subscriptions the push service reports as gone (404/410) are deleted, and
   `push_sent` rows older than 3 days are cleaned up.
4. The **service worker** (`public/push-sw.js`) shows the notification. Tapping it opens the
   matching screen.

Security:
- `push_subscriptions` rows are visible only to their owner, and only in a household they
  belong to. They're deleted automatically when the person leaves the household.
- `push_sent` has RLS on and no policies, so only the server can use it.
- The VAPID private key and the cron secret live only in Supabase secrets and Vault.

## Setup (you)

Run these from the project folder. Keep the private key and the cron secret out of the repo
and out of chat.

1. Generate the keys and a cron secret:
   ```sh
   npx web-push generate-vapid-keys
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```
2. Add them as Edge Function secrets:
   ```sh
   npx supabase secrets set VAPID_PUBLIC_KEY=<public> VAPID_PRIVATE_KEY=<private> \
     VAPID_SUBJECT=mailto:<your email> PUSH_CRON_SECRET=<cron secret>
   ```
3. Apply the migration and deploy the functions:
   ```sh
   npx supabase db push --remote
   npx supabase functions deploy send-reminders vapid-public-key
   ```
4. In the Supabase SQL editor, give the cron job the project URL and the same cron secret:
   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
   select vault.create_secret('<cron secret>', 'push_cron_secret');
   ```
5. Push to `main` so Vercel deploys the new service worker.

## Checking it

- On Android (Chrome), open the site. On iPhone, add it to the Home Screen and open it from
  there. Then turn notifications on in Settings.
- Add a medication with a time a few minutes from now. Within 10 minutes of that time a
  notification should arrive, and tapping it should open Today.
- Recent cron runs: `select status, return_message, start_time from cron.job_run_details
  order by start_time desc limit 5;`
- Function output and errors: Supabase dashboard → Edge Functions → send-reminders → Logs.
  The response says how many were planned, sent and removed.

## Local testing

`npx supabase functions serve --env-file <file>` with throwaway keys and secrets in a file
outside the repo. Call it with `curl -X POST -H "x-cron-secret: <secret>"
http://127.0.0.1:54321/functions/v1/send-reminders`. The service worker only exists in a
production build (`npm run build && npm run preview`), not in `npm run dev`.
