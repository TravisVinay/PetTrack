// Seeds a demo household into the LOCAL Supabase stack for recording the demo video.
// Never point this at the hosted project.
//
//   npx supabase start
//   node demo/seed.mjs
//
// Creates two fresh test accounts each run (owner "Alex" and member "Sam"), a household,
// three pets, care logs, medications, doses, weights and a vet appointment. The generated
// test credentials go to demo/.demo-session.json (git-ignored) for demo/record.mjs.

import { execSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const status = JSON.parse(
  execSync('npx supabase status -o json', {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }),
)
const url = status.API_URL
const anonKey = status.ANON_KEY
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url)) {
  throw new Error(`Refusing to seed a non-local Supabase: ${url}`)
}

const run = Date.now().toString(36)
const accounts = {
  alex: {
    email: `alex-${run}@pettrack.test`,
    password: randomBytes(12).toString('hex'),
  },
  sam: {
    email: `sam-${run}@pettrack.test`,
    password: randomBytes(12).toString('hex'),
  },
}

async function signUp({ email, password }) {
  const client = createClient(url, anonKey, { auth: { persistSession: false } })
  const { error } = await client.auth.signUp({ email, password })
  if (error) throw error
  const { error: e2 } = await client.auth.signInWithPassword({
    email,
    password,
  })
  if (e2) throw e2
  return client
}

function ok({ data, error }) {
  if (error) throw error
  return data
}

const now = new Date()
const at = (daysAgo, h, m = 0) => {
  const d = new Date(now)
  d.setDate(d.getDate() - daysAgo)
  d.setHours(h, m, 0, 0)
  return d.toISOString()
}
const dateOnly = (daysAgo) => at(daysAgo, 12).slice(0, 10)

const alex = await signUp(accounts.alex)
const sam = await signUp(accounts.sam)

// Household + clinic
const household = ok(
  await alex.rpc('create_household', {
    household_name: 'Maple Street',
    member_display_name: 'Alex',
  }),
)
ok(
  await alex
    .from('households')
    .update({
      vet_clinic_name: 'Greenwood Animal Hospital',
      vet_clinic_phone: '(206) 555-0142',
      vet_clinic_address: '1200 Greenwood Ave N, Seattle, WA',
    })
    .eq('id', household.id),
)

// Sam joins with an invite
const invite = ok(
  await alex.rpc('create_household_invite', {
    target_household_id: household.id,
  }),
)
ok(
  await sam.rpc('join_household', {
    invite_code: invite.code,
    member_display_name: 'Sam',
  }),
)

// Pets
const insertPet = async (pet) =>
  ok(
    await alex
      .from('pets')
      .insert({ household_id: household.id, ...pet })
      .select()
      .single(),
  )

const biscuit = await insertPet({
  name: 'Biscuit',
  species: 'dog',
  breed: 'Golden Retriever',
  sex: 'male',
  neutered: true,
  birthday: '2021-04-12',
  weight_kg: 31.5,
  feedings: ['Breakfast', 'Dinner'],
  quick_logs: ['walked', 'bath', 'groomed'],
  notes: 'Allergic to chicken. Loves the lake.',
})
const miso = await insertPet({
  name: 'Miso',
  species: 'cat',
  breed: 'Orange Tabby',
  sex: 'male',
  neutered: true,
  birthday: '2019-09-03',
  weight_kg: 5.2,
  feedings: ['Breakfast', 'Dinner'],
  quick_logs: ['bath'],
})
const clover = await insertPet({
  name: 'Clover',
  species: 'rabbit',
  breed: 'Holland Lop',
  sex: 'female',
  neutered: true,
  birthday: '2023-03-20',
  weight_kg: 1.8,
  feedings: ['Morning greens', 'Evening pellets'],
  quick_logs: ['groomed'],
})

// Care logs: today's breakfast by Sam, walk by Alex; Biscuit's last bath 34 days ago.
const log = (client, pet, type, logged_at, label = null) =>
  client.from('care_logs').insert({
    household_id: household.id,
    pet_id: pet.id,
    type,
    logged_at,
    label,
  })

const logs = [
  [sam, biscuit, 'fed', at(0, 7, 45), 'Breakfast'],
  [alex, biscuit, 'walked', at(0, 7, 10)],
  [sam, miso, 'fed', at(0, 7, 50), 'Breakfast'],
  [alex, clover, 'fed', at(0, 8, 5), 'Morning greens'],
  [alex, biscuit, 'bath', at(34, 17, 30)],
  [sam, miso, 'bath', at(60, 18)],
  [alex, clover, 'groomed', at(5, 19)],
]
for (let d = 1; d <= 14; d++) {
  logs.push([d % 2 ? alex : sam, biscuit, 'fed', at(d, 7, 40), 'Breakfast'])
  logs.push([d % 2 ? sam : alex, biscuit, 'fed', at(d, 18, 15), 'Dinner'])
  logs.push([d % 3 ? alex : sam, biscuit, 'walked', at(d, 7, 5)])
  logs.push([d % 2 ? sam : alex, miso, 'fed', at(d, 7, 50), 'Breakfast'])
  logs.push([d % 2 ? alex : sam, miso, 'fed', at(d, 18, 20), 'Dinner'])
}
for (const l of logs) ok(await log(...l))

// Medications
const apoquel = ok(
  await alex
    .from('medications')
    .insert({
      household_id: household.id,
      pet_id: biscuit.id,
      name: 'Apoquel',
      dose: '16 mg tablet',
      frequency: 'daily',
      times_of_day: ['08:00', '20:00'],
      start_date: dateOnly(40),
      notes: 'Give with food.',
    })
    .select()
    .single(),
)
const heartworm = ok(
  await alex
    .from('medications')
    .insert({
      household_id: household.id,
      pet_id: miso.id,
      name: 'Heartworm prevention',
      dose: '1 topical tube',
      frequency: 'every_n_days',
      interval_days: 30,
      times_of_day: ['09:00'],
      start_date: dateOnly(30),
    })
    .select()
    .single(),
)
ok(
  await sam
    .from('medication_doses')
    .insert({ medication_id: apoquel.id, given_at: at(0, 8, 2) }),
)
ok(
  await alex
    .from('medication_doses')
    .insert({ medication_id: heartworm.id, given_at: at(30, 9, 10) }),
)

// Weights: Biscuit's chart over ~4 months
const biscuitWeights = [29.8, 30.1, 30.4, 30.2, 30.8, 31.1, 31.5]
for (let i = 0; i < biscuitWeights.length; i++) {
  ok(
    await alex.from('weights').insert({
      household_id: household.id,
      pet_id: biscuit.id,
      weight_kg: biscuitWeights[i],
      measured_at: at(120 - i * 20, 10),
    }),
  )
}

// Vet visit tomorrow for Miso
ok(
  await alex.from('appointments').insert({
    household_id: household.id,
    pet_id: miso.id,
    starts_at: at(-1, 10, 30),
    clinic: 'Greenwood Animal Hospital',
    reason: 'Annual checkup and vaccines',
  }),
)

writeFileSync(
  new URL('./.demo-session.json', import.meta.url),
  JSON.stringify(
    {
      url,
      anonKey,
      accounts,
      pets: { biscuit: biscuit.id, miso: miso.id, clover: clover.id },
    },
    null,
    2,
  ),
)
console.log(
  `Seeded household "${household.name}" with 3 pets. Session saved to demo/.demo-session.json`,
)
