'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function ReconciliationRun() {
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function run() {
    setPending(true)
    try {
      const response = await fetch('/api/v1/admin/reconciliation/run', { method: 'POST' })
      setMessage(response.ok ? 'Reconciliation queued.' : 'Could not queue reconciliation.')
    } catch {
      setMessage('Could not queue reconciliation.')
    } finally {
      setPending(false)
    }
  }

  return <div className="admin-nav">
    <button className="button button-primary" type="button" disabled={pending} onClick={run}>Run reconciliation</button>
    <button className="button" type="button" onClick={() => router.refresh()}>Refresh alerts</button>
    {message && <span role="status">{message}</span>}
  </div>
}
