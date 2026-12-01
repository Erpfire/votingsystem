import Link from 'next/link'
import { redirect } from 'next/navigation'
import { adminAnalytics, adminOverview, contentIndex } from '@voting/database'
import { batchAdmin } from '@/lib/admin-batches'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase, getDefaultLocale } from '@/lib/database'

export default async function Analytics({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  if (!await getCurrentAccount()) redirect('/sign-in')
  if (!await batchAdmin()) redirect('/account?admin=denied')
  const days = Number((await searchParams).days) === 7 ? 7 : 30
  const db = getDatabase()
  const locale = await getDefaultLocale()
  const [summary, analytics, content] = await Promise.all([
    adminOverview(db), adminAnalytics(db, days), contentIndex(db, locale.id),
  ])
  const number = (value: bigint | string | number) => BigInt(value).toLocaleString('en-IN')
  const biggest = analytics.timeline.reduce((max, row) => BigInt(row.visits) > max ? BigInt(row.visits) : max, 1n)
  const totals = [
    ['Unified votes', summary.total], ['Online votes', summary.online], ['Published collected votes', summary.collected],
    ['Active or paused batches', summary.active_batches], ['Reconciliation alerts', summary.alerts],
    ['Pending comments', summary.pending_comments],
  ] as const

  return <section>
    <h1>Desk analytics</h1>
    <nav className="admin-nav" aria-label="Analytics period">
      <Link className="button" href="/admin">Admin</Link>
      <Link className="button" href="?days=7" aria-current={days === 7 ? 'page' : undefined}>Last 7 days</Link>
      <Link className="button" href="?days=30" aria-current={days === 30 ? 'page' : undefined}>Last 30 days</Link>
    </nav>
    <dl className="context-grid">{totals.map(([label, value]) => <div key={label} className="context-card">
      <dt>{label}</dt><dd className="analytics-value">{number(value)}</dd>
    </div>)}</dl>
    <div className="context-grid">
      <section className="context-card">
        <h2>Daily views</h2>
        {!analytics.timeline.length && <p>Views will appear as people visit matchup pages.</p>}
        <ol className="batch-release-list">{analytics.timeline.map(({ date, visits }) => <li key={date}>
          <time dateTime={date}>{date}</time><span>{number(visits)} views</span>
          <progress aria-label={'Views on ' + date} value={Number(BigInt(visits) * 100n / biggest)} max={100} />
        </li>)}</ol>
      </section>
      <section className="context-card">
        <h2>Views by language</h2>
        <ul className="batch-release-list">{analytics.locales.map(({ code, locale, visits }) =>
          <li key={code}>{locale}<span>{number(visits)}</span></li>)}</ul>
      </section>
      <section className="context-card">
        <h2>Most viewed</h2>
        <ul className="batch-release-list">{analytics.matches.map(({ id, visits }) =>
          <li key={id}>{content.comparisons.find(({ record }) => record.id === id)?.translation?.title ?? 'Matchup'}
            <span>{number(visits)}</span></li>)}</ul>
      </section>
    </div>
  </section>
}
