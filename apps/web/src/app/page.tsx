import Image from 'next/image'
import { featuredComparison } from '@voting/database'
import { getDatabase, getDefaultLocale } from '../lib/database'

export default async function Home() {
  const locale = await getDefaultLocale()
  const matchup = await featuredComparison(getDatabase(), locale.id)
  const number = new Intl.NumberFormat(locale.code)

  return (
    <div className="desk">
      <section className="desk-heading" aria-labelledby="desk-title">
        <p className="section-label">Community poll</p>
        <h1 id="desk-title">{matchup?.title ?? 'Voting Desk'}</h1>
        {matchup && <p className="desk-description">{matchup.description}</p>}
      </section>
      {matchup && (
        <section className="matchup" aria-label="Poll preview">
          <header className="matchup-header">
            <h2>Poll preview</h2>
            <span><i aria-hidden="true" /> Voting opens in a future release</span>
          </header>
          <ul className="candidate-grid">
            {matchup.candidates.map((candidate, index) => (
              <li key={candidate.id} className="candidate" data-tone={index % 2 ? 'green' : 'saffron'}>
                {candidate.imageUrl && (
                  <Image src={candidate.imageUrl} width={160} height={160} alt="" unoptimized className="candidate-image" />
                )}
                <div className="candidate-body">
                  <h3>{candidate.name}</h3>
                  <p><span>{number.format(candidate.totalVotes ?? 0n)}</span> total votes</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
