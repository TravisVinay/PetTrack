---
id: "027"
title: Dark mode
week: 5
status: todo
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
- [ ] Theme follows the phone's setting by default and can be set to Light or Dark in Settings
- [ ] Every screen is readable in dark mode at phone width, including the emergency and results screens
- [ ] No white flash when opening the app in dark mode
