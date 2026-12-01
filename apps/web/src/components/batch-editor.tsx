'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'

type Matchup = { id: string; title: string; candidates: { id: string; name: string }[] }

export function BatchEditor({ matches, states }: { matches: Matchup[]; states: { code: string; name: string }[] }) {
  const router = useRouter()
  const requestId = useRef<string | undefined>(undefined)
  const [matchId, setMatchId] = useState('')
  const [mode, setMode] = useState('UNIFORM')
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const [pending, setPending] = useState(false)
  const choice = matches.find(({ id }) => id === matchId)

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const field = (key: string) => String(data.get(key) ?? '')
    setPending(true)
    setMessage('')
    setError(false)
    try {
      requestId.current ??= crypto.randomUUID()
      const milestones = mode === 'CUSTOM'
        ? field('milestones').split(/\r?\n/).filter((line) => line.trim()).map((line) => {
          const [scheduledAt, voteIncrement] = line.split(',').map((item) => item.trim())
          return { scheduledAt, voteIncrement: Number(voteIncrement) }
        }) : undefined
      const response = await fetch('/api/v1/admin/vote-batches', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: requestId.current, comparisonId: matchId, contestantId: field('contestantId'),
          stateCode: field('stateCode'), totalVotes: Number(field('totalVotes')),
          startAt: new Date(field('startAt') + 'Z').toISOString(), endAt: new Date(field('endAt') + 'Z').toISOString(),
          scheduleType: mode, steps: mode !== 'CUSTOM' && field('steps') ? Number(field('steps')) : undefined,
          milestones, notes: field('notes'),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Batch could not be created.')
      requestId.current = undefined
      form.reset()
      setMatchId('')
      setMode('UNIFORM')
      setMessage(result.queued ? 'The offline release is scheduled.' : 'Batch saved in PostgreSQL. The release queue is unavailable.')
      router.replace('/admin/vote-batches?id=' + result.batch.id)
      router.refresh()
    } catch (problem) {
      setError(true)
      setMessage(problem instanceof Error ? problem.message : 'Batch could not be created.')
    } finally {
      setPending(false)
    }
  }

  return <form className="admin-form admin-editor" onSubmit={create}>
    <h2>Schedule collected votes</h2>
    <label>Matchup<select value={matchId} onChange={(event) => setMatchId(event.target.value)} required>
      <option value="">Choose a matchup</option>{matches.map(({ id, title }) => <option value={id} key={id}>{title}</option>)}
    </select></label>
    <label>Contestant<select key={matchId} name="contestantId" required>
      <option value="">Choose a contestant</option>
      {choice?.candidates.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
    </select></label>
    <label>State or union territory<select name="stateCode">
      <option value="UNSPEC">Unspecified</option>{states.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
    </select></label>
    <label>Total collected votes<input name="totalVotes" type="number" min="1" max="2147483647" required /></label>
    <label>Release schedule<select value={mode} onChange={(event) => setMode(event.target.value)}>
      <option value="UNIFORM">Uniform</option><option value="RANDOMIZED">Randomized</option><option value="CUSTOM">Custom milestones</option>
    </select></label>
    <label>Release starts (UTC)<input name="startAt" type="datetime-local" step="1" required /></label>
    <label>Release ends (UTC)<input name="endAt" type="datetime-local" step="1" required /></label>
    {mode === 'CUSTOM'
      ? <label>Milestones (timestamp, votes per line)<textarea name="milestones" required placeholder="2027-01-01T12:00:00Z, 50" /></label>
      : <label>Number of release steps<input type="number" name="steps" min="1" max="300" defaultValue="20" /></label>}
    <label>Collection notes<textarea name="notes" maxLength={3000} /></label>
    {message && <p role={error ? 'alert' : 'status'} className={error ? 'form-error' : 'form-success'}>{message}</p>}
    <button className="button button-primary" disabled={pending} type="submit">Schedule batch</button>
  </form>
}
