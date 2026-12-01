import Link from 'next/link'
import { notFound } from 'next/navigation'
import { publicComparisons } from '@voting/database'
import { deskCopy, matchupPath } from '@voting/i18n'
import { getDatabase } from '@/lib/database'
import { getLocale } from '@/lib/localization'

export default async function PublicResults({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await getLocale((await params).locale)
  if (!locale) notFound()
  const copy = deskCopy(locale.code)
  const matches = await publicComparisons(getDatabase(), locale.langIds, { sort: 'popular' })
  const number = new Intl.NumberFormat(locale.code)
  return <section className="match-detail">
    <header className="match-head"><h1>{copy.overview}</h1></header>
    <ul className="match-list public-scoreboard">
      {matches.map((match) => {
        const total = match.candidates.reduce((sum, item) => sum + (item.totalVotes ?? 0n), 0n)
        return <li key={match.id}><Link href={matchupPath(locale.code, match.category.slug, match.slug)}>
          <span>{match.category.name}</span><strong>{match.title}</strong>
          <p>{number.format(total)} {copy.total}</p>
          <div className="result-track" aria-hidden="true">
            {total > 0n && match.candidates.map((candidate) => <i key={candidate.id} style={{
              flexGrow: Number((candidate.totalVotes ?? 0n) * 10000n / total),
              background: candidate.accentColor ?? 'var(--green)',
            }} />)}
          </div>
        </Link></li>
      })}
    </ul>
    {!matches.length && <p className="empty-state">{copy.empty}</p>}
  </section>
}
