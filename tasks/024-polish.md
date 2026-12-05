---
id: "024"
title: Polish, accessibility and mobile pass
week: 5
status: done
depends: ["016","020"]
---

## Goal
It feels like a finished app.

## Steps
- Empty, loading and error states; consistent spacing
- Accessibility: labels, contrast, keyboard and screen reader basics
- Test on iPhone and Android sizes; fix issues from user testing

## Done when
- [x] No dead ends or broken states in the main flows

## Notes
- Audit found loading, empty and error states (with retry) already in place on every
  data-loading screen, plus not-found states for pets, medications and appointments.
- Fixed:
  - Page changes (`src/components/usePageChange.ts`): new page starts at the top, focus moves
    to its heading (screen readers announce it), tab title follows the heading.
  - Failed form submits jump to the first invalid field (`src/lib/useFocusInvalid.ts`) on the
    pet, medication, appointment, clinic, create-household and join forms.
  - Shared `inputClass`/`labelClass` (`src/components/formStyles.ts`) and `FieldError`
    replace seven copies.
  - Settings: invite links load error now has "Try again"; "Link copied" and members loading
    are announced.
  - Result banner "Checked …" line no longer uses opacity (was ~4.5:1 on red).
- Left over:
  - Real-device check (iPhone and Android) wasn't reported back; worth doing before the demo.
  - "Fix issues from user testing" waits on task 018; turn its findings into new tasks.
