---
id: '029'
title: Demo video
week: 5
status: done
depends: ['025']
---

## Goal

A 60–120 second demo video with captions, made by Claude Code from a script committed in
`demo/`, committed as an .mp4 and linked from the portfolio's Relic 05 card.

## Steps

- Script in `demo/script.md` (scenes, titles, narration/caption lines)
- Seed a demo household in the local Supabase; record each scene from the real app
- Windows text-to-speech voiceover, burned-in captions, plus `demo/captions.srt`
- Commit `demo/pettrack-demo.mp4`; link it from the portfolio card

## Done when

- [x] Video is between 60 and 120 seconds, with captions
- [x] Script and build tools are committed in `demo/`
- [x] `demo/pettrack-demo.mp4` committed and linked from the portfolio

## Notes

- 105 seconds, 1920x1080, 8 scenes: intro, Today, live sync (two phones), medications,
  pet page, symptom check, emergency, outro.
- Fully reproducible: `node demo/build.mjs` (see `demo/README.md`). It reseeds fresh test
  accounts each run, so recordings never depend on leftover local data.
- Added `playwright-core` as a dev dependency; it drives the installed Edge, so no browser
  download. Its video recorder uses the winget FFmpeg copied into Playwright's folder.
- The voice is Windows' built-in Zira voice. To use your own voice, change `voice.ps1` to
  copy in your own recording of each line; captions and timing follow the clips' lengths.
