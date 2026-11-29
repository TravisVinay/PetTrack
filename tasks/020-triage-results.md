---
id: "020"
title: Triage results screen and history
week: 5
status: done
depends: ["019"]
---

## Goal
Show the result clearly and save it.

## Steps
- Urgency banner (color + words), why (the rules that fired), common causes to ask the vet
  about, what to watch for, vet summary (copy/share)
- Disclaimer on every result
- Saved to `symptom_checks`; shown in the pet's history

## Done when
- [x] Results are readable on a phone and appear in history

## Notes
- Result page (`TriageResultPage`, `/health/check/result?check=`): a check made on this phone
  is read from local storage (works offline, sent from here); a past one is loaded from
  `symptom_checks` and never re-sent. Shows "Checked <time> by <member>". Unknown urgency
  values read as "call your vet", never lower.
- Past emergency checks open read-only (signs + why, poison hotlines if a toxin was involved),
  without "Get help now" again.
- "Share with your vet": Web Share API, falling back to copying the summary to the clipboard.
  Text is the triage `vet_summary`, or built from flags/answers for emergency and older checks.
- History: "Health checks" on each pet page (`CheckHistory.tsx`), newest first, with urgency
  badge, one-line summary and time; checks still queued on this phone show as "Not synced yet".
  Pure helpers in `checkHistory.ts` (badges, summaries, share text, merge), unit-tested.
- Every result keeps the call button, the emergency-signs box and the disclaimer.
- Left over: new checks don't sync live to other members (no broadcast trigger on
  `symptom_checks`; they appear on the next load). History shows the latest 20.
