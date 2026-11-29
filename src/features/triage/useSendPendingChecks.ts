import { useEffect } from 'react'
import { flushChecks } from './pendingChecks.ts'
import { sendCheck } from './symptomChecksApi.ts'

/** Sends symptom checks saved on this device when the app opens or goes online. */
export function useSendPendingChecks() {
  useEffect(() => {
    const send = () => void flushChecks(sendCheck)
    send()
    window.addEventListener('online', send)
    return () => window.removeEventListener('online', send)
  }, [])
}
