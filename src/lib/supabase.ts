import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types.ts'
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from './env.ts'

if (!isSupabaseConfigured) {
  throw new Error(
    'Supabase is not configured. Copy .env.example to .env.local, fill in ' +
      'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then restart `npm run dev`.',
  )
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey)
