'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import type { BuilderCopy } from '@voting/i18n'

type Entry = { id: string; name: string; imageUrl: string | null; categoryIds: string[]; introduction: string }
type Category = { id: string; name: string }
const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join('').toUpperCase()

export function MatchupBuilder({ roster, categories, locale, signedIn, copy }: {
  roster: Entry[]; categories: Category[]; locale: string; signedIn: boolean; copy: BuilderCopy
}) {
  const router = useRouter()
  const [firstId, setFirstId] = useState('')
  const [secondId, setSecondId] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [href, setHref] = useState<string>()
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const ready = Boolean(firstId && secondId && firstId !== secondId)
  const filteredRoster = categoryFilter ? roster.filter(({ categoryIds }) => categoryIds.includes(categoryFilter)) : roster
  const endpoint = '/api/v1/suggestions?locale=' + encodeURIComponent(locale)

  useEffect(() => {
    setHref(undefined)
    if (!ready) return
    const current = new AbortController()
    const query = new URLSearchParams({ firstId, secondId })
    void fetch(endpoint + '&' + query, { signal: current.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((match) => { if (!current.signal.aborted) setHref(match?.href ?? undefined) })
      .catch(() => {})
    return () => current.abort()
  }, [endpoint, firstId, secondId, ready])

  function randomPair() {
    const first = Math.floor(Math.random() * roster.length)
    const remaining = roster.filter((_, index) => index !== first)
    setFirstId(roster[first].id)
    setSecondId(remaining[Math.floor(Math.random() * remaining.length)].id)
    setMessage('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')
    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstId, secondId, categoryId: form.get('categoryId'), description: form.get('description') }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      if (result.href) {
        router.push(result.href)
        return
      }
      setMessage(copy.queued)
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error && locale === 'en' ? error.message : copy.failed)
    } finally {
      setSubmitting(false)
    }
  }

  function selection(label: string, id: string, other: string, select: (id: string) => void) {
    const candidate = roster.find((entry) => entry.id === id)
    return <div className="builder-side">
      <div className="builder-portrait" aria-hidden="true">{candidate?.imageUrl
        ? <img src={candidate.imageUrl} alt="" width={120} height={120} />
        : <span>{candidate ? initials(candidate.name) : '—'}</span>}</div>
      <label>{label}<select required value={id} onChange={(event) => { select(event.target.value); setMessage('') }}>
        <option value="">{copy.choose}</option>
        {roster.map((item) => <option key={item.id} value={item.id} disabled={item.id === other}>{item.name}</option>)}
      </select></label>
    </div>
  }

  return <>
  <form className="builder-form" onSubmit={submit}>
    <div className="builder-pair">
      {selection(copy.first, firstId, secondId, setFirstId)}
      <span className="builder-vs" aria-hidden="true">VS</span>
      {selection(copy.second, secondId, firstId, setSecondId)}
    </div>
    <div className="builder-actions">
      <button className="button" type="button" disabled={roster.length < 2} onClick={randomPair}>{copy.random}</button>
      {href && <Link className="button button-primary" href={href}>{copy.existing}</Link>}
    </div>
    {ready && !href && (signedIn ? <div className="builder-submit">
      <label>{copy.category}<select name="categoryId" required defaultValue="">
        <option value="" disabled>{copy.chooseCategory}</option>
        {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>{copy.description}<textarea name="description" rows={3} maxLength={1000} /></label>
      <button type="submit" className="button button-primary" disabled={submitting}>{copy.submit}</button>
    </div> : <Link className="button" href="/sign-in">{copy.signIn}</Link>)}
    <p role="status">{message}</p>
  </form>
  <section className="catalog" aria-labelledby="builder-roster">
    <h2 id="builder-roster">{copy.roster}</h2>
    <div className="builder-actions roster-filters" role="group" aria-label={copy.category}>
      {[{ id: '', name: copy.all }, ...categories].map(({ id, name }) => <button className="button"
        type="button" key={id} onClick={() => setCategoryFilter(id)} aria-pressed={categoryFilter === id}>{name}</button>)}
    </div>
    {filteredRoster.length ? <ul className="builder-roster">{filteredRoster.map((candidate) => <li key={candidate.id}>
      <button type="button" title={candidate.introduction} aria-pressed={candidate.id === firstId || candidate.id === secondId}
        onClick={() => {
          setMessage('')
          if (candidate.id === firstId) setFirstId('')
          else if (candidate.id === secondId) setSecondId('')
          else if (firstId) setSecondId(candidate.id)
          else setFirstId(candidate.id)
        }}>
        {candidate.imageUrl ? <img src={candidate.imageUrl} alt="" width={56} height={56} />
          : <span aria-hidden="true">{initials(candidate.name)}</span>}
        <strong>{candidate.name}</strong>
      </button>
    </li>)}</ul> : <p>{copy.emptyRoster}</p>}
  </section>
  </>
}
