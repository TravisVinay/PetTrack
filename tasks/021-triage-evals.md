---
id: "021"
title: Triage test scenarios
week: 5
status: done
depends: ["019"]
---

## Goal
Evidence that triage leans safe.

## Steps
- `tests/triage-scenarios.json`: 15-20 scenarios with expected minimum urgency
- A Vitest suite that runs them through `triage()` (red flags first, as the app does) and
  reports pass/fail
- Bonus: a vet or vet tech reviews scenarios and results

## Done when
- [x] Pass rate recorded in `docs/TRIAGE_EVALS.md`; no scenario comes back less urgent than expected

## Notes
- 20 scenarios in `tests/triage-scenarios.json`, run by `tests/triage-scenarios.test.ts` in the
  app's order (red flags, then form-implied flags, then `triage()`). Pass = at least as urgent as
  expected. The suite also rejects unknown ids so typos can't pass by accident.
- First run: 18/20. Two real gaps, both fixed by raising urgency only:
  - Cat (or unknown species) "Straining to poop" now implies the urinary-blockage red flag
    unless the owner answers that pee comes out normally (`pee_amount` follow-up now asked for
    `constipated`). Dogs unchanged.
  - Rabbits, small mammals and unknown species eating less get at least `vet_24h` (GI stasis).
- After fixes: 20/20, none less urgent and none more urgent than expected. Write-up in
  `docs/TRIAGE_EVALS.md`.
- Added `mightBe()` in `redFlags.ts` (species can't be ruled out unless known); `catLike` in
  the triage rules uses it. `tests/` is now type-checked via `tsconfig.app.json`.
- Left over: the bonus vet/vet-tech review isn't done (table ready in `docs/TRIAGE_EVALS.md`).
  Expected levels were written by the developer from general first-aid guidance.
