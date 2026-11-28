---
id: "014"
title: Invite people to the household
week: 3
status: done
depends: ["005"]
---

## Goal
Share the household with roommates, family or a sitter.

## Steps
- Owner creates an invite link/code (expires; single- or multi-use)
- Joining via the link adds the user as a member
- Members list in Settings; owner can remove members

## Done when
- [x] A second account joins via link and sees the same pets and logs

## Notes
- Migration `20261128000000_household_invites.sql`: owner-only `household_invites` table;
  `create_household_invite` (12-char random code, 1–30 days, single- or multi-use),
  `get_household_invite` (preview: household name, inviter, status) and `join_household`
  (locks the invite row, checks expiry/uses, idempotent for existing members). Tests in
  `supabase/tests/database/invites.test.sql`.
- **One household per user.** The app only shows one household, so `join_household` refuses
  if you're already in another; members can Leave in Settings first. Multiple households /
  switching is not supported.
- `/join/:code` sits inside `RequireAuth` but outside `HouseholdGate`. Signed-out visitors go
  to sign-in and come back (including via the email link, `emailRedirectTo` = origin + path);
  `safeNextPath` only allows same-site paths.
- Settings: members list (owner removes others, members leave), owner-only invite links with
  copy / native share, active links list with revoke. Links last 7 days (fixed in the UI).
- Removing a member doesn't kick their open session live; they lose access on next load.
- Verified end to end on the local stack with a two-account script (join, then the joiner
  reads the owner's pet and care log; a used single-use link is refused).
- `supabase db push` with CLI v3 targets the **local** stack; hosted needs
  `npx supabase db push --remote`. Pushed both this migration and task 009's realtime one,
  which had never reached hosted.
