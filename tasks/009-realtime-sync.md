---
id: "009"
title: Live sync between household members
week: 2
status: done
depends: ["008"]
---

## Goal
When one person logs something, everyone else sees it without refreshing.

## Steps
- Subscribe to Supabase Realtime for the household's care logs (later meds/appointments too)
- Handle reconnects and avoid duplicate entries

## Done when
- [x] Two browsers signed in as two members: a log on one appears on the other within a couple of seconds

## Notes
- Verified on the local Supabase stack with two signed-in members (a script, not two
  browsers): the other member got the log after ~30 ms and its undo after ~45 ms; a user
  from another household was refused the channel.
- **Left over: migration `20261123000000_household_realtime.sql` may not be on the hosted
  project yet.** You: `npx supabase db push`, then repeat the two-browser check on the
  hosted app. (When finishing, `supabase migration list --linked` timed out, so this
  couldn't be checked.)
- Changes go out through a trigger (`realtime.broadcast_changes`) on a private channel
  `household:<id>`, not "postgres_changes", because that can't filter DELETE events by
  household and Undo wouldn't sync. A policy on `realtime.messages` lets only members of
  that household listen; tested in `supabase/tests/database/realtime.test.sql`.
  Medications and appointments (011–013) can attach the same
  `private.broadcast_household_change()` trigger.
- The app doesn't apply incoming changes itself: `useHouseholdChanges` bumps
  `QuickLogProvider`'s `version` and the lists reload, so nothing is ever shown twice.
  `createSyncController` (`src/lib/householdSync.ts`, unit-tested) merges a burst of changes
  into one reload, and reloads once after a reconnect, when the tab becomes visible again,
  or when the network comes back. A real dropped connection wasn't tested by hand.
- Each member's own log triggers one extra reload (~250 ms later). It's harmless because the
  list stays on screen while it reloads.
- Tests must run from an uppercase `C:\` path. From `c:\` or Git Bash, every vitest file
  fails with "failed to find the current suite" (this was already the case before this task).
