---
id: "001"
title: Scaffold the React + TypeScript app
week: 1
status: done
depends: []
---

## Goal
A running Vite + React + TypeScript app that installs as a PWA, with linting, tests and routing ready.

## Steps
- `npm create vite@latest . -- --template react-ts`
- Add Tailwind CSS, React Router, `vite-plugin-pwa` (app name "PetTrack", placeholder icons)
- Add Vitest + Testing Library with one sample test
- Add ESLint + Prettier; npm scripts: `dev`, `build`, `test`, `lint`
- Create folders: `src/features/`, `src/components/`, `src/lib/`
- Simple layout: header + bottom nav (Today, Pets, Health, Settings) with placeholder pages

## Done when
- [x] `npm run dev` shows the layout and nav works on a phone-sized screen
- [x] `npm run build`, `npm test` and `npm run lint` all pass

## Notes
- TypeScript is pinned to 6.0. The Vite template now ships TypeScript 7 + oxlint, but
  `typescript-eslint` doesn't support 7 yet, so oxlint was dropped in favour of the ESLint +
  Prettier setup this task asks for. Revisit when `typescript-eslint` supports TS 7.
- Scaffolded in a temp folder and copied in, so the existing README and .gitignore were kept.
- `npm run lint` runs ESLint and a Prettier check. Prettier ignores `*.md` so task files and
  docs keep their hand formatting. Extra scripts: `format`, `test:watch`.
- Tailwind v4 via `@tailwindcss/vite` (no `tailwind.config.js`); React Router 8 in
  declarative mode (`BrowserRouter` + `Routes`).
- PWA icons in `public/` are placeholders (white paw on teal); replace in the polish task (024).
- Phone-width layout was checked by hand in browser DevTools; nav behaviour is also covered
  by `src/App.test.tsx`.
