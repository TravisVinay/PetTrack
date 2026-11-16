---
id: "002"
title: Create the Supabase project and connect it
week: 1
status: done
depends: ["001"]
---

## Goal
The app talks to a Supabase project, with keys kept out of git.

## Steps
- **You:** create a free project at supabase.com (Claude can't create accounts for you)
- Install Supabase CLI and `@supabase/supabase-js`; `supabase init` for local migrations
- `.env.local` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; add `.env.example` (no real values)
- `src/lib/supabase.ts` client

## Done when
- [x] App connects (e.g. a test query succeeds) and `.env.local` is git-ignored

## Notes
- Supabase CLI is a dev dependency (`npx supabase ...`); `supabase init` created `supabase/`.
- The Supabase dashboard now calls the anon key the "publishable" key and its snippet names
  the variable `VITE_SUPABASE_PUBLISHABLE_KEY`. This project keeps `VITE_SUPABASE_ANON_KEY`
  (as in CLAUDE.md); the publishable key is the value that goes in it.
- A new project has no tables, so the "test query" is `checkConnection` in
  `src/lib/checkConnection.ts`: it calls the auth settings endpoint with the key. Settings
  shows the result in a "Backend" box. This is a developer aid; remove or hide it in the
  polish task (024).
- `src/lib/supabase.ts` throws a clear error if the env vars are missing. Nothing imports it
  yet; sign-in (004) is the first user.
- Left over: the local project is not linked to the hosted one (`supabase link`) and no
  migrations exist yet. Both belong to task 003.
