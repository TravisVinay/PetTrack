import { useEffect, useState } from 'react'
import {
  checkConnection,
  type ConnectionResult,
} from '../../lib/checkConnection.ts'
import {
  isSupabaseConfigured,
  supabaseAnonKey,
  supabaseUrl,
} from '../../lib/env.ts'

function describe(result: ConnectionResult | null) {
  if (!isSupabaseConfigured) {
    return {
      dot: 'bg-amber-500',
      text: 'Not configured. Copy .env.example to .env.local, fill it in and restart the dev server.',
    }
  }
  if (!result) return { dot: 'bg-slate-400', text: 'Checking…' }
  switch (result.status) {
    case 'connected':
      return { dot: 'bg-emerald-500', text: 'Connected to Supabase' }
    case 'rejected':
      return {
        dot: 'bg-red-500',
        text: `Supabase rejected the key (${result.detail}). Check VITE_SUPABASE_ANON_KEY.`,
      }
    case 'unreachable':
      return {
        dot: 'bg-red-500',
        text: `Can't reach Supabase (${result.detail}). Check VITE_SUPABASE_URL.`,
      }
  }
}

export default function BackendStatus() {
  const [result, setResult] = useState<ConnectionResult | null>(null)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let cancelled = false
    checkConnection(supabaseUrl, supabaseAnonKey).then((r) => {
      if (!cancelled) setResult(r)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const { dot, text } = describe(result)

  return (
    <div className="mt-6 rounded-lg border border-slate-200 p-3">
      <h2 className="text-sm font-semibold text-slate-700">Backend</h2>
      <p role="status" className="mt-1 flex items-start gap-2 text-sm">
        <span
          aria-hidden="true"
          className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dot}`}
        />
        {text}
      </p>
    </div>
  )
}
