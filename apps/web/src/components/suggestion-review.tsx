'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function SuggestionReview({ id }: { id: string }) {
  const router = useRouter()
  const [action, setAction] = useState('')
  const [message, setMessage] = useState('')
  async function review(action: 'approve' | 'reject') {
    setAction(action)
    setMessage('')
    try {
      const response = await fetch('/api/v1/admin/suggestions/' + id, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
      })
      if (!response.ok) throw new Error((await response.json()).error)
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save the review.')
      setAction('')
    }
  }
  return <div>
    <div className="builder-actions">
      <button type="button" disabled={Boolean(action)} onClick={() => void review('approve')} className="button button-primary">Approve</button>
      <button type="button" disabled={Boolean(action)} onClick={() => void review('reject')} className="button">Decline</button>
    </div>
    {message && <p role="status">{message}</p>}
  </div>
}
