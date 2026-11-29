---
id: "021"
title: Triage test scenarios
week: 5
status: todo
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
- Pass rate recorded in `docs/TRIAGE_EVALS.md`; no scenario comes back less urgent than expected
