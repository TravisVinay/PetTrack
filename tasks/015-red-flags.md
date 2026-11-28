---
id: "015"
title: Emergency red-flag rules (no AI)
week: 4
status: done
depends: ["006"]
---

## Goal
A tested, plain-code check that catches "go to the vet now" situations. See `docs/SYMPTOM_CHECKER.md`.

## Steps
- `src/features/triage/redFlags.ts`: list of red flags (id, label, species it applies to, why)
- `checkRedFlags(input, pet)` returns matched flags
- Unit test for **every** rule, including species-specific ones (bloat in dogs, urinary blockage in cats)

## Done when
- [x] All rules have passing tests; the list matches the design doc

## Notes
- `checkRedFlags(input)` takes only the owner's answers, not the pet. Species decides which
  questions are *asked* (`redFlagsFor` / `toxinsFor`), but any box the owner ticks always
  counts, even for another species (e.g. a male dog that can't pee). Cautious by design.
- Pets with species "other" (or an unrecognised value) are asked every question.
- Poisons are a separate `TOXINS` list under the `toxin` flag; naming one counts as the flag.
  Lilies are offered for cats only. The result lists named poisons so the emergency screen
  (016) can show poison hotlines.
- Each flag has a `why` line for the emergency screen.
- A test reads `docs/SYMPTOM_CHECKER.md` and fails if the bullet count drifts from the code.
- No UI yet: the checkboxes come in 017 (symptom form), the emergency screen in 016.
