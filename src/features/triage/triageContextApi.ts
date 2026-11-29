import { supabase } from '../../lib/supabase.ts'
import {
  MEAL_DAYS,
  buildTriageContext,
  type TriageContext,
} from './triageContext.ts'

const DAY_MS = 86_400_000
/** Enough weigh-ins to see a 90-day trend ending at the latest one. */
const WEIGHT_LOOKBACK_DAYS = 365

/** Loads what the app knows about a pet and sums it up for triage. */
export async function loadTriageContext(
  petId: string,
  now: Date = new Date(),
): Promise<TriageContext> {
  const logsSince = new Date(now.getTime() - (MEAL_DAYS + 1) * DAY_MS)
  const weightsSince = new Date(now.getTime() - WEIGHT_LOOKBACK_DAYS * DAY_MS)

  const [pet, medications, logs, weights] = await Promise.all([
    supabase
      .from('pets')
      .select(
        'name, species, breed, sex, neutered, birthday, weight_kg, feedings',
      )
      .eq('id', petId)
      .single(),
    supabase
      .from('medications')
      .select(
        'name, dose, frequency, interval_days, times_of_day, start_date, end_date, active',
      )
      .eq('pet_id', petId),
    supabase
      .from('care_logs')
      .select('type, label, logged_at')
      .eq('pet_id', petId)
      .gte('logged_at', logsSince.toISOString()),
    supabase
      .from('weights')
      .select('weight_kg, measured_at')
      .eq('pet_id', petId)
      .gte('measured_at', weightsSince.toISOString()),
  ])
  for (const result of [pet, medications, logs, weights]) {
    if (result.error) throw result.error
  }

  return buildTriageContext({
    pet: { ...pet.data!, feedings: pet.data!.feedings ?? [] },
    medications: medications.data!,
    logs: logs.data!,
    weights: weights.data!,
    now,
  })
}
