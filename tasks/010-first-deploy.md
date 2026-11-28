---
id: "010"
title: Deploy to Vercel
week: 2
status: done
depends: ["009"]
---

## Goal
A real URL you can open on your phone and share.

## Steps
- **You:** push the repo to GitHub and connect it to Vercel; set env vars there
- Set Supabase auth redirect URLs for the production domain
- Install the PWA on your phone and test it

## Done when
- [x] Production URL works end to end on a phone; pushing to `main` redeploys

## Notes
- Production URL: https://pet-track.vercel.app (Vercel project connected to GitHub `main`).
  Per-deploy URLs (`pet-track-<hash>-travis-vinay.vercel.app`) sit behind Vercel login;
  share the production one.
- `vercel.json`: rewrites every path without a file extension to `index.html`, so links
  like `/pets/:id` work on refresh, and serves `sw.js` with no caching so installed PWAs
  pick up new deploys.
- Vercel env vars: only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- Supabase Auth URL config: Site URL `https://pet-track.vercel.app`; redirect URLs
  `https://pet-track.vercel.app/**` and `http://localhost:5173/**`. Sign-in uses
  `window.location.origin`, so no code change was needed.
- `supabase/config.toml` auth URLs only affect the local Supabase stack, so they were left as is.
- Phone test (magic-link sign-in, install to home screen) passed.
