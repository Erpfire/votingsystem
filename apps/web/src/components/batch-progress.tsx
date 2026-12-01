'use client'

import { useEffect, useState, type FormEvent } from 'react'
import type { batchDetails } from '@voting/database'

type Detail = NonNullable<Awaited<ReturnType<typeof batchDetails>>>

export function BatchProgress({ initial }: { initial: Detail }) {
  const [detail, setDetail] = useState(initial)
  const id = initial.batch.id
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  async function refresh() {
    const response = await fetch('/api/v1/admin/vote-batches/' + id, { cache: 'no-store' })
    if (response.ok) setDetail(await response.json())
  }

  async function change(action: 'pause' | 'resume' | 'accelerate' | 'cancel', endAt?: string) {
    if (action === 'cancel' && !window.confirm('Cancel the remaining releases? Published votes are retained.')) return
    setPending(true)
    setMessage('')
    setError(false)
    try {
      const response = await fetch('/api/v1/admin/vote-batches/' + id + '/' + action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: endAt ? JSON.stringify({ endAt: new Date(endAt + 'Z').toISOString() }) : undefined,
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Batch operation failed.')
      setMessage(result.queued ? 'Batch updated.' : 'Batch updated. Queue recovery will retry pending releases.')
      await refresh()
    } catch (problem) {
      setError(true)
      setMessage(problem instanceof Error ? problem.message : 'Batch operation failed.')
    } finally {
      setPending(false)
    }
  }

  function accelerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = new FormData(event.currentTarget).get('endAt')
    if (typeof value === 'string' && value) void change('accelerate', value)
  }
  useEffect(() => {
    const timer = setInterval(() => { void refresh().catch(() => {}) }, 2000)
    return () => clearInterval(timer)
  }, [id])

  const { batch, events } = detail
  return <article className="admin-editor">
    <h2>Batch progress</h2>
    <p>{batch.status.replaceAll('_', ' ')} · {batch.publishedVotes.toLocaleString()} of {batch.totalVotes.toLocaleString()} votes published</p>
    <progress aria-label="Votes published" value={batch.publishedVotes} max={batch.totalVotes} />
    {batch.notes && <p>{batch.notes}</p>}
    {['ACTIVE', 'PAUSED'].includes(batch.status) && <>
      <div className="admin-nav" aria-label="Batch controls">
        <button className="button" type="button" disabled={pending}
          onClick={() => void change(batch.status === 'ACTIVE' ? 'pause' : 'resume')}>
          {batch.status === 'ACTIVE' ? 'Pause' : 'Resume'}
        </button>
        <button className="button" type="button" disabled={pending} onClick={() => void change('cancel')}>Cancel remaining</button>
      </div>
      <form className="admin-form" onSubmit={accelerate}>
        <label>Earlier release end (UTC)<input name="endAt" type="datetime-local" step="1" required /></label>
        <button className="button" type="submit" disabled={pending}>Accelerate</button>
      </form>
    </>}
    {message && <p role={error ? 'alert' : 'status'} className={error ? 'form-error' : 'form-success'}>{message}</p>}
    <ul className="batch-release-list">
      {events.map((event) => <li key={event.id}>
        <time dateTime={new Date(event.scheduledAt).toISOString()}>{new Date(event.scheduledAt).toISOString().replace('T', ' ').slice(0, 19)} UTC</time>
        <span>{event.voteIncrement.toLocaleString()} votes</span><span>{event.status.toLowerCase()}{event.errorMessage ? ' · ' + event.errorMessage : ''}</span>
      </li>)}
    </ul>
  </article>
}
