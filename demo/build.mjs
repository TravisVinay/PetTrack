// Builds the demo video from demo/script.md.
//
//   npx supabase start
//   npx vite --mode demo --port 5199 --strictPort   (in another terminal; see demo/README.md)
//   node demo/build.mjs
//
// Steps: read the script -> seed fresh demo data -> speak each line (Windows voice) ->
// record each scene in Edge -> draw the 1920x1080 backgrounds -> put the phone recordings
// on them -> add the voiceover and burn in the captions -> demo/pettrack-demo.mp4
// (+ demo/captions.srt).

import { execFileSync, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { recordScenes, SCENE_PHONES } from './record.mjs'

const DEMO = resolve(import.meta.dirname)
const BUILD = join(DEMO, 'build')
const BASE_URL = process.env.DEMO_URL ?? 'http://localhost:5199'
const W = 1920
const H = 1080
const FPS = 30
const LEAD = 0.5 // silence before the first line of a scene
const GAP = 0.35 // silence between lines
const TAIL = 0.9 // silence after the last line of a scene

const FFMPEG = findTool('ffmpeg')
const FFPROBE = findTool('ffprobe')

function findTool(name) {
  const onPath = spawnSync(name, ['-version'], { stdio: 'ignore' })
  if (onPath.status === 0) return name
  const winget = join(
    process.env.LOCALAPPDATA ?? '',
    'Microsoft',
    'WinGet',
    'Links',
    `${name}.exe`,
  )
  if (existsSync(winget)) return winget
  throw new Error(
    `${name} not found. Install FFmpeg: winget install Gyan.FFmpeg`,
  )
}

function ffmpeg(args, cwd = BUILD) {
  const r = spawnSync(
    FFMPEG,
    ['-hide_banner', '-loglevel', 'error', '-y', ...args],
    {
      cwd,
      encoding: 'utf8',
    },
  )
  if (r.status !== 0) throw new Error(`ffmpeg failed:\n${r.stderr}`)
}

const probeDuration = (file) =>
  Number(
    execFileSync(
      FFPROBE,
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'csv=p=0',
        file,
      ],
      {
        encoding: 'utf8',
      },
    ).trim(),
  )

// 1. Read the script ---------------------------------------------------------------------
function parseScript(md) {
  const scenes = []
  for (const line of md.split(/\r?\n/)) {
    const head = line.match(/^## (.+)$/)
    if (head) {
      const [id, title = '', subtitle = ''] = head[1]
        .split('|')
        .map((s) => s.trim())
      scenes.push({ id, title, subtitle, lines: [] })
    } else if (line.startsWith('- ') && scenes.length) {
      const [caption, spoken] = line
        .slice(2)
        .split('||')
        .map((s) => s.trim())
      scenes.at(-1).lines.push({ caption, spoken: spoken || caption })
    }
  }
  return scenes
}

// 4. Backgrounds ---------------------------------------------------------------------------
// Phone screen positions on the 1920x1080 frame (the recordings are 390x844).
// Captions sit in the left column, under the scene title.
const ONE_PHONE = [{ x: 1250, y: 60, w: 444, h: 960 }]
const TWO_PHONES = [
  { x: 980, y: 130, w: 412, h: 892, label: 'Alex’s phone' },
  { x: 1444, y: 130, w: 412, h: 892, label: 'Sam’s phone' },
]
const layoutFor = (scene) =>
  scene.id === 'outro'
    ? []
    : (SCENE_PHONES[scene.id]?.length ?? 1) > 1
      ? TWO_PHONES
      : ONE_PHONE

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function backgroundHtml(scene, phones) {
  const textWidth = phones.length > 1 ? 720 : 960
  const big = scene.id === 'intro' || scene.id === 'outro'
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0}
  body{width:${W}px;height:${H}px;overflow:hidden;font-family:'Segoe UI',system-ui,sans-serif;
    background:radial-gradient(circle at 15% 20%,#ccfbf1 0,transparent 45%),
      radial-gradient(circle at 85% 90%,#99f6e4 0,transparent 40%),linear-gradient(135deg,#f0fdfa,#e6fffa);
    color:#0f172a;position:relative}
  .text{position:absolute;left:140px;top:${big ? 230 : 250}px;width:${textWidth}px}
  .brand{display:inline-flex;align-items:center;gap:14px;background:#0f766e;color:#fff;
    font-weight:600;font-size:30px;padding:10px 24px 10px 14px;border-radius:999px}
  .brand .paw{width:44px;height:44px;border-radius:999px;background:rgba(255,255,255,.18);
    display:grid;place-items:center;font-size:24px}
  h1{font-size:${big ? 128 : 88}px;line-height:1.05;font-weight:700;margin-top:34px;letter-spacing:-1.5px}
  p{font-size:42px;line-height:1.3;color:#334155;margin-top:24px}
  .bezel{position:absolute;background:#0f172a;border-radius:52px;box-shadow:0 30px 80px rgba(15,118,110,.35)}
  .label{position:absolute;font-size:28px;font-weight:600;color:#0f766e;text-align:center}
  </style></head><body>
  <div class="text">
    ${scene.id === 'intro' || scene.id === 'outro' ? '' : '<span class="brand"><span class="paw">🐾</span>PetTrack</span>'}
    <h1>${esc(scene.title)}</h1>
    <p>${esc(scene.subtitle)}</p>
  </div>
  ${phones
    .map(
      (
        p,
      ) => `<div class="bezel" style="left:${p.x - 16}px;top:${p.y - 16}px;width:${p.w + 32}px;height:${p.h + 32}px"></div>
    ${p.label ? `<div class="label" style="left:${p.x}px;top:${p.y - 66}px;width:${p.w}px">${esc(p.label)}</div>` : ''}`,
    )
    .join('')}
  </body></html>`
}

async function drawBackgrounds(scenes) {
  const browser = await chromium.launch({ channel: 'msedge' })
  const page = await browser.newPage({ viewport: { width: W, height: H } })
  for (const scene of scenes) {
    await page.setContent(backgroundHtml(scene, layoutFor(scene)))
    await page.screenshot({ path: join(BUILD, `bg-${scene.id}.png`) })
  }
  await browser.close()
}

// Captions -------------------------------------------------------------------------------
const srtTime = (t) => {
  const ms = Math.round(t * 1000)
  const pad = (n, l = 2) => String(n).padStart(l, '0')
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`
}

// Main -----------------------------------------------------------------------------------
const scenes = parseScript(readFileSync(join(DEMO, 'script.md'), 'utf8'))
rmSync(BUILD, { recursive: true, force: true })
mkdirSync(join(BUILD, 'audio'), { recursive: true })
console.log(
  `Script: ${scenes.length} scenes, ${scenes.reduce((n, s) => n + s.lines.length, 0)} lines`,
)

// 2. Fresh demo data
if (!process.argv.includes('--no-seed')) {
  console.log('Seeding demo data...')
  execFileSync(process.execPath, [join(DEMO, 'seed.mjs')], { stdio: 'inherit' })
}
const session = JSON.parse(
  readFileSync(join(DEMO, '.demo-session.json'), 'utf8'),
)

// 3. Voice
console.log('Speaking the script...')
const lines = scenes.flatMap((s, si) =>
  s.lines.map((l, li) =>
    Object.assign(l, { out: join(BUILD, 'audio', `s${si}-l${li}.wav`) }),
  ),
)
writeFileSync(
  join(BUILD, 'lines.json'),
  JSON.stringify(lines.map((l) => ({ text: l.spoken, out: l.out }))),
)
execFileSync(
  'powershell',
  [
    '-NoProfile',
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    join(DEMO, 'voice.ps1'),
    '-Lines',
    join(BUILD, 'lines.json'),
  ],
  {
    stdio: 'inherit',
  },
)

// Timings: each scene is LEAD + lines with GAPs + TAIL.
let clock = 0
for (const scene of scenes) {
  scene.start = clock
  let t = LEAD
  for (const line of scene.lines) {
    line.duration = probeDuration(line.out)
    line.at = t // within the scene
    line.globalAt = clock + t
    t += line.duration + GAP
  }
  scene.duration = t - GAP + TAIL
  scene.cues = scene.lines.map((l) => l.at)
  clock += scene.duration
}
const total = clock
console.log(`Length: ${total.toFixed(1)}s`)
if (total < 60 || total > 120)
  console.warn(`Warning: ${total.toFixed(1)}s is outside 60-120s`)

// Captions file
const srt = lines
  .map((l, i) => {
    const next = lines[i + 1]
    const end = Math.min(
      l.globalAt + l.duration + 0.3,
      next ? next.globalAt - 0.05 : total,
    )
    return `${i + 1}\n${srtTime(l.globalAt)} --> ${srtTime(end)}\n${l.caption}\n`
  })
  .join('\n')
writeFileSync(join(DEMO, 'captions.srt'), srt)
writeFileSync(join(BUILD, 'captions.srt'), srt)

// 4. Record
console.log('Recording scenes...')
const recordings = await recordScenes({
  baseUrl: BASE_URL,
  session,
  outDir: join(BUILD, 'rec'),
  scenes: scenes.filter((s) => s.id !== 'outro'),
})

console.log('Drawing backgrounds...')
await drawBackgrounds(scenes)

// 5. Compose each scene (silent)
console.log('Composing...')
for (const scene of scenes) {
  const phones = layoutFor(scene)
  const recs = recordings[scene.id] ?? []
  const args = [
    '-loop',
    '1',
    '-framerate',
    String(FPS),
    '-t',
    scene.duration.toFixed(3),
    '-i',
    `bg-${scene.id}.png`,
  ]
  recs.forEach((r) =>
    args.push('-ss', Math.max(0, r.offset).toFixed(3), '-i', r.path),
  )
  let filter = ''
  let last = '0:v'
  recs.forEach((r, i) => {
    const p = phones[i]
    filter += `[${i + 1}:v]fps=${FPS},scale=${p.w}:${p.h}:flags=lanczos,tpad=stop_mode=clone:stop_duration=30[p${i}];`
    filter += `[${last}][p${i}]overlay=${p.x}:${p.y}:shortest=0[o${i}];`
    last = `o${i}`
  })
  filter += `[${last}]format=yuv420p[v]`
  ffmpeg([
    ...args,
    '-filter_complex',
    filter,
    '-map',
    '[v]',
    '-t',
    scene.duration.toFixed(3),
    '-r',
    String(FPS),
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '18',
    `scene-${scene.id}.mp4`,
  ])
}
writeFileSync(
  join(BUILD, 'scenes.txt'),
  scenes.map((s) => `file 'scene-${s.id}.mp4'`).join('\n'),
)
ffmpeg([
  '-f',
  'concat',
  '-safe',
  '0',
  '-i',
  'scenes.txt',
  '-c',
  'copy',
  'video.mp4',
])

// 6. Voiceover track: every line placed at its start time
const audioIn = lines.flatMap((l) => ['-i', l.out])
const mix =
  lines
    .map(
      (l, i) =>
        `[${i}:a]aresample=48000,adelay=${Math.round(l.globalAt * 1000)}:all=1[a${i}]`,
    )
    .join(';') +
  `;${lines.map((_, i) => `[a${i}]`).join('')}amix=inputs=${lines.length}:normalize=0,apad,atrim=0:${total.toFixed(3)}[a]`
ffmpeg([
  ...audioIn,
  '-filter_complex',
  mix,
  '-map',
  '[a]',
  '-ac',
  '2',
  'voice.wav',
])

// 7. Final: video + voice + burned-in captions, fade in and out
// Captions: bottom-left, inside the left column (SRT styles use a 384x288 canvas).
const style =
  'FontName=Segoe UI,FontSize=11,Alignment=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H20433A0F,BorderStyle=3,Outline=4,Shadow=0,MarginV=22,MarginL=30,MarginR=212'
ffmpeg([
  '-i',
  'video.mp4',
  '-i',
  'voice.wav',
  '-vf',
  `subtitles=captions.srt:force_style='${style}',fade=t=in:st=0:d=0.5,fade=t=out:st=${(total - 0.8).toFixed(2)}:d=0.8`,
  '-c:v',
  'libx264',
  '-preset',
  'slow',
  '-crf',
  '20',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
  '-af',
  'loudnorm=I=-16:TP=-1.5:LRA=11',
  '-ar',
  '48000',
  '-c:a',
  'aac',
  '-b:a',
  '160k',
  '-shortest',
  join(DEMO, 'pettrack-demo.mp4'),
])
console.log(
  `Done: demo/pettrack-demo.mp4 (${probeDuration(join(DEMO, 'pettrack-demo.mp4')).toFixed(1)}s), demo/captions.srt`,
)
