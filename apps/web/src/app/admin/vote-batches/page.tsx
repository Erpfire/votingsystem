import Link from 'next/link'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { batchDetails, batchList, publicComparisons, selectStates } from '@voting/database'
import { BatchEditor } from '@/components/batch-editor'
import { BatchProgress } from '@/components/batch-progress'
import { batchAdmin } from '@/lib/admin-batches'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase, getDefaultLocale } from '@/lib/database'

export default async function VoteBatches({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  if (!await getCurrentAccount()) redirect('/sign-in')
  if (!await batchAdmin()) redirect('/account?admin=denied')
  const id = z.uuid().safeParse((await searchParams).id)
  const db = getDatabase()
  const locale = await getDefaultLocale()
  const [batches, matches, states, detail] = await Promise.all([
    batchList(db), publicComparisons(db, locale.id, { limit: 300 }), selectStates(db),
    id.success ? batchDetails(db, id.data) : null,
  ])
  return <section>
    <h1>Offline vote batches</h1>
    <nav className="admin-nav" aria-label="Offline votes">
      <Link className="button" href="/admin">Admin</Link>
      <Link className="button" href="/admin/vote-batches">Schedule batch</Link>
    </nav>
    <div className="admin-columns">
      <div className="admin-content-list">
        {batches.map((batch) => <Link key={batch.id} href={'/admin/vote-batches?id=' + batch.id}
          aria-current={id.success && id.data === batch.id ? 'page' : undefined}>
          {matches.find((match) => match.id === batch.comparisonId)?.title ?? 'Matchup'} · {batch.totalVotes} · {batch.status.toLowerCase()}
        </Link>)}
      </div>
      {detail ? <BatchProgress key={detail.batch.id} initial={detail} /> : <BatchEditor matches={matches} states={states} />}
    </div>
  </section>
}
