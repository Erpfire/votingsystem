'use client'

import { useState, type FormEvent } from 'react'

export function VoterPreferences({ states, current, emailOptIn, dailyReminderOptIn }: {
  states: { code: string; name: string }[]; current: string | null; emailOptIn: boolean; dailyReminderOptIn: boolean
}) {
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const selected = fields.get('state') || null
    setPending(true)
    setMessage('')
    try {
      const result = await fetch('/api/v1/profile', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ defaultStateCode: selected, emailOptIn: fields.has('resultEmails'), dailyReminderOptIn: fields.has('reminderEmails') }),
      })
      if (!result.ok) throw new Error()
      setError(false)
      setMessage('Voting preference saved.')
    } catch {
      setError(true)
      setMessage('Could not save your voting preference. Try again.')
    } finally {
      setPending(false)
    }
  }

  return <form className="account-form" onSubmit={save}>
    <label>Preferred voting state
      <select name="state" defaultValue={current ?? ''}>
        <option value="">Ask me when I vote</option>
        {states.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}
      </select>
    </label>
    <label className="checkbox"><input type="checkbox" name="resultEmails" defaultChecked={emailOptIn} />Email me matchup results</label>
    <label className="checkbox"><input type="checkbox" name="reminderEmails" defaultChecked={dailyReminderOptIn} />Email me a daily voting reminder</label>
    {message && <p role={error ? 'alert' : 'status'} className={error ? 'form-error' : 'form-success'}>{message}</p>}
    <button type="submit" className="button" disabled={pending}>Save voting preference</button>
  </form>
}
