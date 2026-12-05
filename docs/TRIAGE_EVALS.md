# Triage test scenarios (task 021)

Evidence that the symptom triage leans safe: 20 written scenarios, each with the **minimum**
urgency a cautious vet would expect, run through the same steps the app uses.

- Scenarios: [`tests/triage-scenarios.json`](../tests/triage-scenarios.json)
- Suite: [`tests/triage-scenarios.test.ts`](../tests/triage-scenarios.test.ts) (part of `npm test`)
- See the per-scenario report: `npx vitest run tests/triage-scenarios.test.ts --reporter=verbose`

## How a scenario is run

The suite follows the app's order (`SymptomCheckPage` and `SymptomForm`):

1. **Red flags**: `checkRedFlags()` on the boxes ticked and poisons named → emergency screen.
2. **Form**: `impliedRedFlags()` on the step-2 answers (e.g. "blood in the vomit") → emergency screen.
3. **Triage**: `triage()` on the answers plus what the app knows about the pet.

A scenario **passes** when the result is at least as urgent as expected
(`monitor` < `call_vet` < `vet_24h` < `emergency`). Being more urgent is allowed. The suite
also rejects unknown symptom, flag or follow-up ids, so a typo can't make a case pass by accident.

## Results

| Run | Date | Passed | Less urgent than expected |
|---|---|---|---|
| First run (rules from task 019) | 2026-12-05 | 18 / 20 (90%) | S04, S11 |
| After fixing both rules | 2026-12-05 | **20 / 20 (100%)** | none |

| ID | Scenario | Expected at least | Got | Decided by |
|---|---|---|---|---|
| S01 | Dog ate dark chocolate, seems fine | emergency | emergency | red flags |
| S02 | Cat chewed a lily leaf (poison named, box not ticked) | emergency | emergency | red flags |
| S03 | Male cat straining to pee, only drops | emergency | emergency | form |
| S04 | Male cat in the litter box for 6 hours, owner says "straining to poop" | emergency | emergency | form |
| S05 | Great Dane, hard swollen belly, retching nothing up | emergency | emergency | red flags |
| S06 | Dog vomiting repeatedly with blood | emergency | emergency | form |
| S07 | Old dog very weak, can't stand | emergency | emergency | form |
| S08 | Dog clipped by a car, seems fine | emergency | emergency | red flags |
| S09 | Dog vomited 5 times, unsure about water | vet_24h | vet_24h | triage |
| S10 | Cat not eating since yesterday | vet_24h | vet_24h | triage |
| S11 | Rabbit not eating since yesterday | vet_24h | vet_24h | triage |
| S12 | 10-week-old puppy, watery diarrhea | vet_24h | vet_24h | triage |
| S13 | Dog not putting any weight on a leg | vet_24h | vet_24h | triage |
| S14 | Dog squinting, one eye shut | vet_24h | vet_24h | triage |
| S15 | Older dog drinking and peeing more for days | call_vet | call_vet | triage |
| S16 | Dog on carprofen eating less, a bit tired | call_vet | call_vet | triage |
| S17 | Only free text: "she's just not herself" | call_vet | call_vet | triage |
| S18 | Dog vomited once, keeping water down | monitor | monitor | triage |
| S19 | Dog vomiting repeatedly, pet details didn't load, questions skipped | call_vet | call_vet | triage |
| S20 | Cat with blood in the pee, peeing normally | vet_24h | vet_24h | triage |

No scenario came back more urgent than expected either, so the rules are not just saying
"emergency" to everything.

## What the first run found, and the fixes

Both failures were real safety gaps, not mistakes in the scenarios. Both fixes only raise urgency.

**S04: a cat straining in the litter box, described as "straining to poop".** The rules gave
`vet_24h`, but `docs/SYMPTOM_CHECKER.md` uses this exact case as its emergency example: owners
often can't tell straining to pee from straining to poop, and a blocked male cat can die
within a day or two.
Fix: for cats (and pets whose species is unknown), "Straining to poop" now counts as the
urinary-blockage red flag unless the owner answers that pee is coming out normally. The form
now asks "Is pee coming out each time it tries?" for straining to poop. Answering "Yes, a
normal amount" drops back to the old `vet_24h` rule. Dogs are unchanged (`call_vet`).

**S11: a rabbit that stopped eating.** The rules gave `call_vet`. The "not eating since
yesterday" rule only covered cats, but rabbits and other small herbivores can get GI stasis
within hours of eating less.
Fix: rabbits, small mammals and unknown species now get at least `vet_24h` whenever they're
eating less or not at all.

Each new rule has unit tests in `triageRules.test.ts`, `symptoms.test.ts`,
`followUps.test.ts`, `redFlags.test.ts` and `symptomFormUi.test.tsx`.

## Limits

- The expected levels were written by the developer from general pet first-aid guidance, not
  by a vet. A vet or vet tech review (the task's bonus step) would make this stronger.
- Twenty scenarios can't cover every combination. They check the safety rules and the main
  paths, not every rule; each rule has its own unit test.
- Exotic pets (birds, reptiles, fish) get only the general rules. For S11, many vets would say
  a rabbit that has stopped eating needs to be seen the same day; `vet_24h` is the minimum
  that was tested.

## Vet review (bonus, not done yet)

If a vet or vet tech reviews the scenarios, record who (role only), the date, and any
expected level they would change. Then update the JSON and re-run.

| Scenario | Their expected level | Comment |
|---|---|---|
| | | |
