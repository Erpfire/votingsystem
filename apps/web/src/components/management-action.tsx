'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'

export function ManagementAction({ endpoint, method, labels, field, note, initialNote }: {
  endpoint: string; method: 'POST' | 'PATCH'; labels: [string, string][];
  field: 'action' | 'payoutStatus'; note: 'reason' | 'adminNotes'; initialNote?: string | null;
}) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    setSaved(false)
    try {
      const response = await fetch(endpoint, { method, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Changes could not be saved.')
      setSaved(true)
      router.refresh()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Changes could not be saved.')
    } finally {
      setPending(false)
    }
  }

  return <form className="admin-form" onSubmit={submit}>
    <label>Action<select name={field}>{labels.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label>Notes<textarea name={note} defaultValue={initialNote ?? ''} /></label>
    <button className="button" type="submit" disabled={pending}>Save action</button>
    {error && <p role="alert" className="form-error">{error}</p>}{saved && <p role="status" className="form-success">Saved.</p>}
  </form>
}
