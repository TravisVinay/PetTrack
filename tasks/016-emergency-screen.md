---
id: "016"
title: Emergency screen
week: 4
status: done
depends: ["015","013"]
---

## Goal
A clear, calm, fast screen for emergencies.

## Steps
- Big "Call your vet" button (household clinic) and "find an emergency vet" guidance
- Poison hotlines shown when a toxin flag matched (verify current numbers)
- Shows which red flags matched and why they're urgent
- Saved to `symptom_checks`

## Done when
- [x] Selecting any red flag shows this screen immediately, even with a bad connection

## Notes
- Flow: `/health/check[?pet=]` (from Health and each pet page) asks the species' red-flag
  questions, with poisons under the toxin flag; a sticky "Get help now" appears once anything
  is ticked and opens `/health/check/emergency?check=&pet=&flags=&toxins=`. The link holds
  everything the screen needs, so it renders with no network at all.
- Emergency screen: big red call button for the household clinic, "vet closed? find an
  emergency vet" (maps search; becomes the main button if no number is saved), poison hotlines
  when the toxin flag matched, each flag's "why", and the disclaimer. "None of these" never
  reassures: it says to call the vet if worried (the symptom form is task 017).
- Hotlines checked on their own sites 2026-11-29: ASPCA (888) 426-4435, Pet Poison Helpline
  (855) 764-7661. Fees differ across their pages ($89/$99), so the app says "a fee may apply".
  A test pins the numbers; re-check before shipping.
- Offline: household, pets (id/name/species) and clinic are written to localStorage
  (`src/lib/localCache.ts`) whenever they load, and `HouseholdGate` falls back to the cached
  household if loading fails. The service worker already serves `index.html` for any route.
- Saving: the check (urgency `emergency`, `result` null, id made on the phone) is queued in
  localStorage and sent right away, on app start and on `online` (`pendingChecks.ts`). A
  duplicate (`23505`) counts as saved; permanent errors and checks older than 30 days are
  dropped; each send times out after 15 s. Database tests cover the offline-style insert and
  the duplicate refusal.
- Fixed while testing: the queue's "in progress" marker got stuck after an empty run, which
  would have stopped all later sends.
- Left over: clear the device cache on sign-out (shared phones) — suggest adding to 024; a cold
  start offline with an expired session wasn't tested. A check made without choosing a pet
  isn't saved (the table needs a pet).
