import Image from 'next/image'
import type { ReactNode } from 'react'
import type { PublicComparison } from '@voting/database'

export type PollCopy = { total: string; noVotes: string; matchup: string }

export function PollBoard({ match, locale, copy, action, candidateAction, picked, friendPick, friendLabel }: {
  match: PublicComparison; locale: string; copy?: PollCopy; action?: ReactNode
  candidateAction?: (candidate: PublicComparison['candidates'][number]) => ReactNode
  picked?: string; friendPick?: string; friendLabel?: string
}) {
  const format = new Intl.NumberFormat(locale)
  const percentFormat = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
  const total = match.candidates.reduce((sum, contestant) => sum + (contestant.totalVotes ?? 0n), 0n)
  const colors = ['#b45417', '#216b4c', '#315b8f', '#864879']
  return (
    <section className="poll-board" aria-label={copy?.matchup ?? 'Matchup'}>
      <div className="candidate-grid" data-pair={match.candidates.length === 2}>
        {match.candidates.map((contestant, index) => {
          const count = contestant.totalVotes ?? 0n
          const percent = total ? Number(count * 1000n / total) / 10 : 0
          const initials = contestant.name.split(' ').slice(0, 2).map((word) => Array.from(word)[0]).join('')
          return (
            <article key={contestant.id} className="candidate" data-picked={picked === contestant.id} style={{ '--candidate-color':
              contestant.accentColor ?? colors[index % colors.length] } as React.CSSProperties}>
              <div className="candidate-visual">
                {contestant.imageUrl
                  ? <Image src={contestant.imageUrl} alt="" width={160} height={160} unoptimized className="candidate-image" />
                  : <span className="candidate-initials" aria-hidden="true">{initials}</span>}
              </div>
              <h3>{contestant.name}</h3>
              {friendPick === contestant.id && <span className="friend-pick">{friendLabel}</span>}
              <p className="candidate-votes"><strong>{format.format(count)}</strong> {copy?.total ?? 'total votes'}</p>
              {total > 0n && <p className="candidate-percent">{percentFormat.format(percent / 100)}</p>}
              {candidateAction?.(contestant)}
            </article>
          )
        })}
        {match.candidates.length === 2 && <span className="versus" aria-hidden="true">VS</span>}
      </div>
      {action}
      <div className="poll-results">
          <div className="result-track" aria-hidden="true">
            {total > 0n && match.candidates.map((contestant, index) => (
              <span key={contestant.id} style={{
                flexGrow: Number((contestant.totalVotes ?? 0n) * 10_000n / total),
                background: contestant.accentColor ?? colors[index % colors.length],
              }} />
            ))}
          </div>
          {total === 0n && <p>{copy?.noVotes ?? 'No votes recorded yet.'}</p>}
      </div>
    </section>
  )
}
