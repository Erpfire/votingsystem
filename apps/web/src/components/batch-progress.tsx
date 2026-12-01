'use client'

import { useEffect, useState } from 'react'
import type { batchDetails } from '@voting/database'

type Detail = NonNullable<Awaited<ReturnType<typeof batchDetails>>>

export function BatchProgress({ initial }: { initial: Detail }) {
  const [detail, setDetail] = useState(initial)
  const id = initial.batch.id
  useEffect(() => {
    const refresh = async () => {
      try {
        const response = await fetch('/api/v1/admin/vote-batches/' + id, { cache: 'no-store' })
        if (response.ok) setDetail(await response.json())
      } catch {}
    }
    const timer = setInterval(() => { void refresh() }, 2000)
    return () => clearInterval(timer)
  }, [id])

  const { batch, events } = detail
  return <article className="admin-editor">
    <h2>Batch progress</h2>
    <p>{batch.status.replaceAll('_', ' ')} · {batch.publishedVotes.toLocaleString()} of {batch.totalVotes.toLocaleString()} votes published</p>
    <progress aria-label="Votes published" value={batch.publishedVotes} max={batch.totalVotes} />
    {batch.notes && <p>{batch.notes}</p>}
    <ul className="batch-release-list">
      {events.map((event) => <li key={event.id}>
        <time dateTime={new Date(event.scheduledAt).toISOString()}>{new Date(event.scheduledAt).toISOString().replace('T', ' ').slice(0, 19)} UTC</time>
        <span>{event.voteIncrement.toLocaleString()} votes</span><span>{event.status.toLowerCase()}</span>
      </li>)}
    </ul>
  </article>
}
