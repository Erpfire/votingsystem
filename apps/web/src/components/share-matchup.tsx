'use client'

import { useState } from 'react'

export function ShareMatchup({ title, pick, label = 'Share matchup', copied = 'Matchup link copied.', path }: {
  title: string; pick?: string; path?: string; label?: string; copied?: string
}) {
  const [status, setStatus] = useState('')
  async function share() {
    const target = new URL(path ?? window.location.href, window.location.origin)
    if (pick) target.searchParams.set('pick', pick)
    else target.searchParams.delete('pick')
    const url = target.href
    try {
      if (navigator.share) {
        await navigator.share({ title, url })
      } else {
        await navigator.clipboard.writeText(url)
        setStatus(copied)
      }
    } catch (error) {
      if (!(error instanceof Error) || error.name !== 'AbortError') setStatus(url)
    }
  }
  return <div className="share-matchup"><button className="button" type="button" onClick={share}>{label}</button>
    {status && <span role="status">{status}</span>}
  </div>
}
