# PetTrack: a shared pet-care tracker with a safety-first symptom check

**[Live app](https://pet-track.vercel.app)** · **[Code](../README.md)** · Built in five weeks
(November–December 2026) as a class "moonshot" project.

## The problem

In most homes, pet care is shared. Partners, roommates, kids and pet sitters all feed the
dog, give the cat her pills and book the vet. The questions that come up every day are
small but constant: *Did anyone feed her this morning? Was the heartworm pill this week or
last? When is the vet visit?* And now and then there's a scarier one: *He's thrown up
twice. Is this an emergency, or can it wait until tomorrow?*

PetTrack answers these from one shared record that updates live on everyone's phone.

## What it does

- **One-tap logging.** Tap *Fed*, *Walked*, *Bath* or *Groomed*. Everyone in the household
  sees who did it and when, live, with Undo for mis-taps.
- **Today view.** What's done and what's left for each pet, today's medication doses and the
  next vet visit.
- **Medications and vet visits.** Dose schedules, "mark as given", appointments, and the
  clinic's number one tap away.
- **Reminders.** Overdue and upcoming doses, tomorrow's vet visit and "no bath in 30 days"
  appear at the top of Today. Push notifications to the phone are built and tested locally,
  but not switched on in production yet.
- **History and weight chart.** A filterable care history for each pet, and a weight chart
  over 3 months, a year or all time ("Up 2.4 lb since Sep 10"), useful to show at the vet.
- **Shared households.** Invite people with a link (single-use or for several people,
  expiring in 7 days).
- **"Something's wrong?"** A symptom check that tells you how urgently to see a vet. It
  covers emergency signs first, then guided questions. It doesn't diagnose.

## How it's built

```mermaid
flowchart LR
  subgraph Phone["Phone (installable PWA)"]
    UI["React + TypeScript<br/>Tailwind"]
    Triage["Symptom check<br/>red flags → follow-ups → rules<br/>(plain code, runs offline)"]
    Cache["Local cache +<br/>pending checks queue"]
  end
  subgraph Supabase
    Auth["Auth<br/>(email)"]
    DB[("Postgres<br/>row-level security<br/>per household")]
    RT["Realtime<br/>(live sync)"]
    Store["Storage<br/>(pet photos)"]
    Fn["Edge Functions<br/>(reminder push,<br/>every 10 min)"]
  end
  Vercel["Vercel<br/>(hosting, deploys from main)"]

  Vercel -- serves --> UI
  UI --> Auth
  UI <--> DB
  RT -- changes --> UI
  DB --> RT
  UI --> Store
  UI --- Triage
  Triage --- Cache
  Cache -- sent when online --> DB
  DB --> Fn
  Fn -. web push .-> Phone
```

- **Frontend:** React, TypeScript and Vite as an installable PWA (no app store), styled with
  Tailwind and designed for phones first.
- **Backend:** Supabase. 12 Postgres tables, all with row-level security turned on.
  **44 row-level security policies** come down to one question: "is the signed-in user a
  member of this row's household?" A few go further and limit people to their own rows, such
  as their own notification devices. Database tests (pgTAP) check that one household can't
  read or change another's data.
- **Live sync:** Supabase Realtime pushes changes to every member's screen.
- **Offline:** recent data is cached on the phone. A symptom check works with no signal and
  is saved to the pet's history once the phone is back online.
- **Reminders:** worked out by one pure, unit-tested function. The same code runs on the
  Today screen and in the scheduled Edge Function that sends push notifications, so the
  phone and the notification always agree.
- **Quality:** 638 automated tests (Vitest and Testing Library), plus database security
  tests, lint and type checks on every change.

## The interesting part: a symptom check that can't talk you out of the vet

The riskiest feature was the symptom check. A wrong "it's probably fine" can hurt a pet,
so I designed it around one idea: **it may over-warn, but it must never under-warn.**

**I started with AI and switched to fixed rules.** The first plan used an LLM for urgency
advice. In week 4 I replaced it with plain-code rules and follow-up questions, like a
symptom-checker website. Rules are predictable, can be tested one by one, need no API key
or server, and work offline. Those properties matter more than eloquence when a pet might
be in danger.

How a check works:

1. **Emergency red flags come first.** Trouble breathing, collapse, possible poisoning,
   bloat, a blocked bladder and similar signs go straight to an emergency screen with the
   vet's number, an emergency-vet search and poison hotlines. Answers in the later steps
   that describe a red flag in other words (such as "blood in the vomit") go there too.
2. **Guided follow-up questions** for each symptom, such as "How many times has it vomited?"
   and "Is it keeping water down?"
3. **Fixed rules** pick one of four levels: *emergency*, *see a vet within 24 hours*, *call
   your vet*, or *watch closely*. They use what the app already knows: species, age,
   current medicines and weight trend.

The safety rules are written into the project and enforced by tests:

- Nothing after the red-flag check can lower the urgency it set.
- When rules disagree, the most urgent one wins. A skipped question never makes the answer
  less urgent.
- If no rule matches, or anything goes wrong, the answer is "Call your vet".
- Every result says: *"This isn't a diagnosis. When in doubt, call your vet."*

### Testing the triage with written scenarios

I wrote 20 realistic scenarios, each with the minimum urgency a cautious vet would expect,
and run them through the same pipeline as the app
([full results](TRIAGE_EVALS.md)).

| Run | Passed | Less urgent than expected |
|---|---|---|
| First run | 18 / 20 (90%) | 2 |
| After fixes | **20 / 20 (100%)** | 0 |

Both failures on the first run were real safety gaps, and finding them was the point:

- **A male cat straining in the litter box** got "see a vet within 24 hours" when the owner
  described it as constipation. Owners often can't tell straining to poop from straining to
  pee, and a blocked bladder can kill a cat within a day or two. For cats this is now an
  emergency, unless the owner confirms pee is coming out normally.
- **A rabbit that stopped eating** only got "call your vet", because the not-eating rule
  only covered cats. Rabbits can develop a dangerous gut slowdown (GI stasis) within hours.
  Now they get at least "within 24 hours".

No scenario came back *more* urgent than expected either, so the rules aren't simply
calling everything an emergency.

## Real people using it

Three or more households used PetTrack for several days.

**What testers asked for:** the two main requests were features:

1. **Dark mode.** The app is light-only. Planned next, following the phone's setting with a
   manual override.
2. **More than one photo per pet.** Each pet has one profile photo; testers wanted a gallery
   of pictures over time. Planned next.

Full notes: [USER_TESTING.md](USER_TESTING.md).

## Polish and accessibility

- Every screen has loading, empty and error states, and "Try again" wherever data loads.
- Designed and checked at phone width: big tap targets, 16px inputs (iOS doesn't zoom in),
  and safe-area spacing for notched phones.
- Screen-reader basics: labelled fields with linked error messages, page changes announced
  by moving focus to the new heading, and live updates announced. A failed form submit
  jumps to the first problem.

## What I'd do next

- **Dark mode** and a **pet photo gallery**, the two top requests from user testing.
- **Switch on push notifications** in production and check delivery on real iPhones and
  Android phones.
- **Vet review of the triage scenarios.** The expected levels were written by me from pet
  first-aid guidance. A vet or vet tech review is the most valuable next step for the
  symptom check.
- **Better coverage for exotic pets.** Birds and reptiles get only the general rules today.
- **Pet-sitter mode.** Temporary access to one household's pets.

---

*PetTrack's symptom check is not a substitute for a veterinarian.*
