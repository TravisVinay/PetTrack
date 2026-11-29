---
id: "019"
title: Guided triage questions (no AI)
week: 5
status: todo
depends: ["017"]
---

## Goal
Turn the symptom form into an urgency level with a short set of follow-up questions, like a
symptom-checker website. Plain code, no AI. See `docs/SYMPTOM_CHECKER.md`.

## Steps
- `src/features/triage/followUps.ts`: a few follow-up questions per symptom, asked only for
  what was chosen in step 2 (e.g. vomiting: how many times in the last day, keeping water
  down?; not eating: for how long?; limping: putting any weight on the leg?)
- `triageRules.ts`: `triage(answers, followUps, context)` returns the urgency
  (`vet_24h | call_vet | monitor`), the rules that fired with a plain-language reason each,
  common causes to ask the vet about, what to watch for, and a vet summary
- Rules can use species and age from `buildTriageContext()` (e.g. a cat not eating for a day,
  very young or senior pets, getting worse) to pick the more urgent level
- When rules disagree the most urgent wins; never lower than any red flag; with no rule
  matched, the answer is `call_vet`, never a blank
- Replaces the "Call your vet for advice" placeholder from 017

## Done when
- Every rule has a passing unit test; sample inputs give the expected urgency and nothing
  falls through to a blank result
