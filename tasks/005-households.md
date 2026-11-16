---
id: "005"
title: Create a household on first sign-in
week: 1
status: done
depends: ["004"]
---

## Goal
Every user belongs to a household.

## Steps
- If the user has no household, show "Create your household" (name, your display name)
- Store the current household in app state; show its name in Settings

## Done when
- [x] A new user can create a household and lands on Today

## Notes
- `HouseholdGate` (in `src/features/household/`) sits between `RequireAuth` and the app
  layout. It loads the user's household, shows `CreateHouseholdPage` if there is none, and
  provides the household to pages via `useHousehold()`.
- Creation goes through the `create_household` database function (`householdApi.ts`), which
  also makes the user the owner.
- A user in several households gets the one they joined first. No switcher yet; revisit
  with invites (task 014) if sitters need to be in more than one.
- Form validation is a pure function (`householdForm.ts`) with unit tests; the flow is
  covered in `src/App.test.tsx` with a fake API. Creating a real household against the
  hosted project was left for manual checking.
- Not included: renaming the household or changing your display name (Settings shows them
  read-only).
