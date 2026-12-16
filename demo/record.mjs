// Records each scene of the demo in Microsoft Edge with Playwright, at phone size.
// Called by demo/build.mjs, which passes each scene's length and the start time of each
// spoken line ("cues"), so taps and scrolls line up with the narration.

import { chromium } from 'playwright-core'

const VIEWPORT = { width: 390, height: 844 }
export const VIDEO_SIZE = VIEWPORT // Playwright records at CSS size; bigger sizes only add padding

// Each scene: the page it opens first (loaded before the clock starts, so loading is cut),
// an optional setup step, and what happens on screen. `cue(i, plus)` waits until spoken
// line i (plus some seconds) starts.
const SCENES = {
  intro: {
    path: () => '/',
    async run({ phone, cue }) {
      await cue(2, 0.5)
      await scrollTo(phone.page, 'text=Biscuit >> nth=0', 'center')
    },
  },

  today: {
    path: () => '/',
    async run({ phone, cue }) {
      await cue(1, 1.2)
      await scrollTo(phone.page, 'text=Reminders', 'start')
      await cue(2, 0.2)
      await scrollTo(phone.page, 'h2:has-text("Medications")', 'start')
    },
  },

  sync: {
    path: () => '/',
    async run({ phones: [, sam], cue }) {
      await cue(1, 1.6)
      await sam.page
        .getByRole('button', { name: /Dinner/ })
        .first()
        .click()
    },
  },

  meds: {
    path: () => '/',
    async setup({ phone }) {
      await scrollTo(
        phone.page,
        'h2:has-text("Medications")',
        'start',
        'instant',
      )
    },
    async run({ phone, cue }) {
      await cue(0, 2.4)
      await phone.page
        .getByRole('button', { name: /^Mark .*Apoquel.*dose given/ })
        .first()
        .click()
    },
  },

  pet: {
    path: (pets) => `/pets/${pets.biscuit}`,
    async run({ phone, cue }) {
      await cue(0, 1.5)
      await scrollTo(phone.page, 'h2:has-text("Medications")', 'start')
      await cue(1, 0)
      await scrollTo(phone.page, 'h2:has-text("Weight")', 'start')
      await cue(1, 2.4)
      await scrollTo(phone.page, 'h2:has-text("Recent activity")', 'start')
    },
  },

  check: {
    path: (pets) => `/pets/${pets.biscuit}`,
    async run({ phone, cue }) {
      const page = phone.page
      await cue(0, 1.0)
      await page.getByText(/Something.s wrong with Biscuit/).click()
      await page.waitForURL(/health\/check/) // Biscuit comes pre-selected from his page
      await cue(1, 0.2)
      await scrollTo(page, 'text=None of these', 'center')
      await pause(900)
      await page.getByText('None of these').click()
      const grp = (t) => page.locator('fieldset', { hasText: t })
      await pause(700)
      await grp('Eating').getByText('Less', { exact: true }).first().click()
      await pause(450)
      await grp('Energy').getByText('Lower', { exact: true }).click()
      await pause(450)
      await scrollTo(page, 'text=Vomited more than once', 'center')
      await page.getByText('Vomited more than once').click()
      await pause(450)
      await scrollTo(page, 'text=When did it start?', 'center')
      await grp('When did it start')
        .getByText('Today', { exact: true })
        .last()
        .click()
      await pause(350)
      await grp('getting').getByText('Same', { exact: true }).click()
      await pause(350)
      await page.getByRole('button', { name: 'Get advice' }).click()
      await page.waitForURL(/check\/result/)
      await cue(3, 0.2)
      await scrollTo(page, 'text=Why', 'start')
    },
  },

  emergency: {
    path: () => '/health/check',
    async run({ phone, cue }) {
      const page = phone.page
      await pause(700)
      await page
        .locator('main')
        .getByText('Miso', { exact: true })
        .first()
        .click()
      await pause(700)
      await scrollTo(page, 'text=Straining to pee with little', 'center')
      await pause(500)
      await page.getByText('Straining to pee with little').click()
      await pause(700)
      if (!/emergency/.test(page.url())) {
        const go = page
          .getByRole('button', { name: /emergency|help|continue|next/i })
          .first()
        if (await go.count()) await go.click()
      }
      await page.waitForURL(/emergency/, { timeout: 5000 }).catch(() => {})
      await cue(1, 1.0)
      await page.mouse.wheel(0, 500)
    },
  },
}

export const SCENE_PHONES = { sync: ['alex', 'sam'] } // default: ['alex']

const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function scrollTo(page, selector, block, behavior = 'smooth') {
  await page
    .locator(selector)
    .first()
    .evaluate((el, opts) => el.scrollIntoView({ ...opts, inline: 'nearest' }), {
      block,
      behavior,
    })
  await pause(behavior === 'smooth' ? 700 : 100)
}

async function signIn(browser, baseUrl, { email, password }) {
  const ctx = await browser.newContext({ viewport: VIEWPORT })
  const page = await ctx.newPage()
  await page.goto(`${baseUrl}/sign-in`)
  await page.fill('input[type=email]', email)
  await page.fill('input[type=password]', password)
  await page.click('button[type=submit]')
  await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'))
  await page.getByRole('heading', { name: 'Today' }).waitFor()
  const state = await ctx.storageState()
  await ctx.close()
  return state
}

/**
 * @param {{ baseUrl: string, session: any, outDir: string,
 *   scenes: { id: string, duration: number, cues: number[] }[] }} opts
 * @returns per scene id: [{ who, path, offset }] — offset is where the scene starts in the video
 */
export async function recordScenes({ baseUrl, session, outDir, scenes }) {
  const browser = await chromium.launch({ channel: 'msedge' })
  const states = {}
  for (const who of ['alex', 'sam'])
    states[who] = await signIn(browser, baseUrl, session.accounts[who])

  const results = {}
  for (const scene of scenes) {
    const run = SCENES[scene.id]
    if (!run) continue
    const who = SCENE_PHONES[scene.id] ?? ['alex']
    const phones = []
    for (const name of who) {
      const ctx = await browser.newContext({
        viewport: VIEWPORT,
        deviceScaleFactor: 2,
        colorScheme: 'light',
        storageState: states[name],
        recordVideo: { dir: `${outDir}/${scene.id}`, size: VIDEO_SIZE },
      })
      const page = await ctx.newPage()
      const created = performance.now()
      phones.push({
        name,
        ctx,
        page,
        created,
        async go(path) {
          await page.goto(baseUrl + path)
          await page.waitForLoadState('networkidle').catch(() => {})
          await pause(600)
        },
      })
    }

    const scenePath = run.path(session.pets)
    await Promise.all(phones.map((p) => p.go(scenePath)))
    if (run.setup) await run.setup({ phone: phones[0], phones })
    const start = performance.now()
    const cue = async (i, plus = 0) => {
      const wait = start + (scene.cues[i] + plus) * 1000 - performance.now()
      if (wait > 0) await pause(wait)
    }

    await run.run({ phone: phones[0], phones, cue, pets: session.pets })
    const end = start + scene.duration * 1000
    if (end > performance.now()) await pause(end - performance.now())

    results[scene.id] = []
    for (const p of phones) {
      const video = p.page.video()
      await p.ctx.close()
      results[scene.id].push({
        who: p.name,
        path: await video.path(),
        offset: (start - p.created) / 1000,
      })
    }
    console.log(`  recorded ${scene.id} (${scene.duration.toFixed(1)}s)`)
  }
  await browser.close()
  return results
}
