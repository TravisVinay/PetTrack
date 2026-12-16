# Demo video

**[pettrack-demo.mp4](pettrack-demo.mp4)**: a 1:45 walkthrough of PetTrack with voiceover and
burned-in captions ([captions.srt](captions.srt) has the same captions as a separate file).

Claude Code made it from [script.md](script.md): the script is the single source for the
narration, the captions and the on-screen titles. Every scene is recorded live from the real
app running against a local database with demo data, not mocked screenshots.

| File | What it does |
|---|---|
| `script.md` | The script: scenes, on-screen titles, and each spoken/caption line |
| `seed.mjs` | Creates a fresh demo household ("Maple Street": Alex, Sam, Biscuit, Miso, Clover) in the **local** Supabase |
| `voice.ps1` | Speaks each line with the built-in Windows voice |
| `record.mjs` | Records each scene in Edge at phone size with Playwright, timing taps to the narration |
| `build.mjs` | Runs everything and composes the final 1920x1080 mp4 with FFmpeg |

## Rebuild it

Needs Windows (for the voice), Microsoft Edge, Docker and FFmpeg
(`winget install Gyan.FFmpeg`).

```sh
npx supabase start
npx vite --mode demo --port 5199 --strictPort
node demo/build.mjs
```

The second command needs a git-ignored `.env.demo.local` pointing at the local stack
(`VITE_SUPABASE_URL=http://127.0.0.1:54321` and the local anon key from `npx supabase status`).

Playwright's video recording looks for its own FFmpeg. Instead of downloading it, copy the
installed one to `%LOCALAPPDATA%\ms-playwright\ffmpeg-1013\ffmpeg-win64.exe`.

Edit `script.md` and rebuild to change the words; the timing follows the narration
automatically. Scene actions live in `record.mjs`, keyed by scene id.
