---
id: "017"
title: Symptom input form
week: 4
status: done
depends: ["015"]
---

## Goal
A guided "Something's wrong" form that's quick to fill in when you're worried.

## Steps
- Entry point on each pet ("Something's wrong")
- Red-flag questions first; then checkbox groups, duration, better/same/worse, eating/drinking/energy, free text
- `buildTriageContext()` (pet details, meds, recent logs, weight trend) with tests
- Until task 019 lands, non-emergency results show "Call your vet for advice"

## Done when
- [x] Form works one-handed on a phone; red flags route to the emergency screen

## Notes
- Entry point and red-flag step came with 016 (`/health/check[?pet=]`). "None of these" now
  opens step 2 on the same page (with "Change" to go back); with several pets, one must be
  chosen first.
- Step 2 (`SymptomForm.tsx`, data in `symptoms.ts`): eating/drinking/energy as one-tap rows,
  symptom chips in the design doc's groups, since when (required), better/same/worse, free
  text (1000 chars). All targets ≥ 44 px; "Get advice" is sticky at the bottom. Needs at
  least one thing described plus a start time.
- Safety: chips that are red flags in other words (blood in vomit/poop → bloody
  vomit/diarrhea, straining to pee → urinary blockage, breathing fast/with effort →
  breathing) turn the button into "Get help now" and go to the emergency screen.
- `buildTriageContext()` (`triageContext.ts`, 14 tests): pet details and age, current
  (not stopped/finished) meds, meals logged on the last 3 full days vs the feeding list, 90-day
  weight change; plus plain highlights (≥ 5% weight change, missed meals, "may just not have
  been logged" when nothing was). Loaded by `loadTriageContext()` while the form is filled
  in; never waited for.
- Result (`/health/check/result`): always "Call your vet for advice" until 019, with call
  button, a red "check the emergency signs" box, "What to tell your vet" and the disclaimer.
  Saved as `call_vet`, `result` null, input = answers + context, via the 016 offline queue
  (row kept on the phone so the page works on reload/offline).
- For 019 (now plain-code rules, no AI): use `input.answers` + `input.context`; the result
  must never go below what
  any red flag (including implied ones) set.
- Left over: no weight log UI yet (task 023), so the weight trend only shows once weights
  exist; a check without a known pet isn't saved.
