---
id: "019"
title: Guided triage questions (no AI)
week: 5
status: done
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
- [x] Every rule has a passing unit test; sample inputs give the expected urgency and nothing
  falls through to a blank result

## Notes
- No AI (decision 2026-11-29): plain code, works offline, no key or edge function.
- Follow-ups (`followUps.ts`): 12 optional questions, shown in step 2 only for what was
  chosen; answers to questions that no longer apply are ignored. "No, can't stand" →
  `collapse` and "only drops / no pee" → `urinary_blockage` are red flags and go to the
  emergency screen.
- Rules (`triageRules.ts`): each described problem yields a finding (default `call_vet`);
  overall rules (worse for a day+, > 3 days, young < 1 y / senior ≥ 10 y with vomiting or
  diarrhea, vomiting while drinking less, meds side effects, ≥ 5% weight change, free text)
  only raise it; the most urgent wins and its reasons are the "Why". `monitor` only comes from
  reassuring answers; unknown species are treated like cats for cat-only dangers; an implied
  red flag returns `emergency` (the page then goes to the emergency screen).
- `triage()` result (urgency, reasons, common causes, watch for, vet summary) is saved as
  `symptom_checks.result`, its urgency as the check's urgency.
- Result page renamed to `TriageResultPage`: banner per level (24 h / call / watch closely),
  every level keeps the call button, the emergency-signs box and the disclaimer.
- Tests: one table row per rule plus caution tests (most urgent wins, never blank, red flags,
  unticked follow-ups ignored, adding answers never lowers).
- Left over: the rules, causes and wording are from general pet-care knowledge and have not
  been reviewed by a vet; treat 021's vet review as important before real users rely on it.
  History and copy/share of results are task 020.
