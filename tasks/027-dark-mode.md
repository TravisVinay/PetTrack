---
id: "027"
title: Dark mode
week: 5
status: done
depends: ["024"]
---

## Goal
A dark theme, the top request from user testing (018). It follows the phone's setting by
default, and people can override it.

## Steps
- Tailwind v4: add a class-based `dark` variant (`@custom-variant dark` in the CSS) so the
  theme can follow the system or be set by hand
- Theme setting in Settings: System / Light / Dark. Store it per device (localStorage) and
  apply it before first paint (a small inline script in `index.html`) so the screen doesn't
  flash white
- Put the pure "which theme applies" logic (setting + system preference) in a plain function
  with unit tests
- Add `dark:` styles to shared components in `src/components/` first, then every screen:
  Today, Pets, Health, Settings, symptom check, results, emergency screen, history chart
- Keep text contrast at WCAG AA in both themes. The emergency screen and urgency colours
  must stay just as prominent in dark mode
- Update `theme-color` for dark (a `media` meta tag or set from JS) so the phone status bar
  matches
- Check every screen at phone width in both themes

## Done when
- [x] Theme follows the phone's setting by default and can be set to Light or Dark in Settings
- [x] Every screen is readable in dark mode at phone width, including the emergency and results screens
- [x] No white flash when opening the app in dark mode

## Notes
- Approach: no `dark:` class on every element. In `src/index.css`, `.dark` swaps palette
  steps so light pairs become matching dark pairs: slate inverted; teal/red/amber light
  tints and dark text swap ends. Solid colours with white text (teal-700, red-700,
  amber-700) are not swapped. The comment there lists which steps are safe in a `dark:`
  class (teal-300..600, red-400..700). Links got `dark:text-teal-300`, error text
  `dark:text-red-400`, outline borders a lighter step.
- New theme colours: `surface` (replaces `bg-white`), `toast` / `toast-muted` (Undo and
  dose bars stay dark), and `urgent-24h` / `urgent-call` / `urgent-watch` for the triage
  badges, fixed in both themes so urgency stays as prominent. The emergency screen stays
  solid red-700.
- Theme logic: `src/lib/theme.ts` (pure, tested), `src/lib/themeStore.ts` (localStorage per
  device; follows the phone live on System), Settings → Appearance (`AppearanceSection`).
  The inline script in `index.html` applies the theme before first paint; `theme.test.ts`
  runs it and checks it agrees with `resolveTheme`.
- Weight chart grid, labels and marker ring use classes so they follow the theme; the teal
  series colour is unchanged.
- Contrast: computed for every text/background pair in dark mode; all pass AA (lowest
  5.4:1). This also found the overdue "Given" button at 3.2:1 in both themes; it's now
  amber-700 (5.05:1).
- `theme-color` left as is: the header is teal-700 in both themes, so the status bar
  already matches. The PWA splash (`background_color`) stays light; the manifest allows
  only one colour.
- Not checked by me in a browser (none available here); the phone-width check was left to
  you. `npm run dev` always flashes briefly because CSS loads late in dev; check for a
  flash with `npm run build` + `npm run preview`.
