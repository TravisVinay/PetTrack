# PetTrack

A shared pet-care tracker for households. Log feedings, walks and baths with one tap, keep
track of medications and vet appointments, and see everything sync live between everyone who
looks after your pets. When something seems wrong, the symptom checker helps you decide how
urgently your pet needs a vet.

**Live app: [pet-track.vercel.app](https://pet-track.vercel.app)** (open it on your phone and
"Add to Home Screen").

## Features
- Pet profiles with photos
- One-tap logs (fed, walked, bath, groomed) with who did it and when, plus Undo
- Today view: what's done and what's left, today's medication doses, the next vet visit
- Medication schedules and doses
- Reminders on Today for due doses, upcoming vet visits and overdue baths
- Care history and a weight chart for each pet
- Vet appointments and saved clinic info with tap-to-call
- Shared households with invite links; changes sync live between members
- "Something's wrong?" symptom check: an emergency red-flag check first, then guided
  follow-up questions and fixed rules that say how urgent it is. No AI; it works offline.

## Stack
React + TypeScript + Vite (installable PWA), Tailwind CSS, Supabase (Postgres with row-level
security, Auth, Realtime, Storage), Vitest + Testing Library, hosted on Vercel.

## Run it locally
```sh
npm install
cp .env.example .env.local   # Supabase URL and anon key (public values only)
npm run db:start             # local Supabase (needs Docker)
npm run dev
```
Checks: `npm test`, `npm run lint`, `npm run build`, `npm run db:test` (database security tests).

## Docs
- [Portfolio write-up](docs/WRITEUP.md)
- [Five-week plan](docs/PLAN.md)
- [Data model and security](docs/DATA_MODEL.md)
- [Symptom triage design](docs/SYMPTOM_CHECKER.md) and [test scenarios](docs/TRIAGE_EVALS.md)
- [User testing](docs/USER_TESTING.md)
- [Tasks](tasks/)

## Working with Claude Code
Open this folder in VS Code with the Claude Code extension, then use:

| Command | What it does |
|---|---|
| `/tasks` | Show the task board and progress |
| `/next-task` | Start (or resume) the next ready task |
| `/finish-task` | Verify the current task, mark it done, commit |
| `/add-task <description>` | Add a new task |

*The symptom checker is not a substitute for a veterinarian.*
