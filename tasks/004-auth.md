---
id: "004"
title: Sign in with email
week: 1
status: done
depends: ["003"]
---

## Goal
Users can sign in with a magic link (or email + password) and sign out.

## Steps
- Sign-in page, auth state hook/context, protected routes
- Sign out in Settings

## Done when
- [x] Signed-out users are sent to sign-in; signed-in users land on Today

## Notes
- Email + password is the main method (sign in and create account); the magic link is a
  secondary button. Reason: Supabase's built-in email sender is heavily rate-limited, so
  link-only sign-in would be fragile for testers.
- Auth state lives in `src/features/auth/` (`AuthProvider`, `useAuth`, `RequireAuth`).
  `App.tsx` wraps all app routes in `RequireAuth`; `/sign-in` is the only public route.
- The redirect behaviour is covered by `src/App.test.tsx` with a fake Supabase client. The
  real sign-up/sign-in flow against the hosted project was left for manual checking.
- You: Supabase dashboard -> Authentication -> URL Configuration -> Site URL must be
  `http://localhost:5173` for confirmation and magic-link emails; add the Vercel URL in
  task 010.
- Not included: password reset ("forgot password"). Add a task if testers need it.
- Still open from task 003: push the migration to the hosted project before task 005.
