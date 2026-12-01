import Link from 'next/link'
import { redirect } from 'next/navigation'
import { listSuggestions, publicCategories, publicRoster } from '@voting/database'
import { SuggestionReview } from '@/components/suggestion-review'
import { batchAdmin } from '@/lib/admin-batches'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase } from '@/lib/database'
import { getLocale } from '@/lib/localization'

export default async function Suggestions() {
  if (!await getCurrentAccount()) redirect('/sign-in')
  if (!await batchAdmin()) redirect('/account?admin=denied')
  const locale = (await getLocale())!
  const db = getDatabase()
  const [queue, roster, categories] = await Promise.all([
    listSuggestions(db), publicRoster(db, locale.langIds, true), publicCategories(db, locale.langIds),
  ])
  const name = (id: string) => roster.find((entry) => entry.id === id)?.name ?? 'Unavailable contestant'
  return <section className="match-detail">
    <h1>Matchup suggestions</h1>
    <Link className="button" href="/admin">Admin</Link>
    {queue.length ? <ul className="suggestion-list review-list">{queue.map((entry) => <li key={entry.id} className="context-card">
      <h2>{name(entry.firstId)} vs {name(entry.secondId)}</h2>
      <p>{categories.find(({ id }) => id === entry.categoryId)?.name ?? 'Unavailable category'} · @{entry.submittedBy}</p>
      {entry.description && <p>{entry.description}</p>}
      <SuggestionReview id={entry.id} />
    </li>)}</ul> : <p className="empty-state">No suggestions awaiting review.</p>}
  </section>
}
