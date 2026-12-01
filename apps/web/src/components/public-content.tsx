import Image from 'next/image'
import Link from 'next/link'
import type { PublicComparison } from '@voting/database'
import { PollBoard } from './poll-board'
import { ShareMatchup } from './share-matchup'

type Category = PublicComparison['category']
const categoryHref = (slug: string) => '/categories/' + encodeURIComponent(slug)
export const matchupHref = (match: PublicComparison) => '/matchups/' + encodeURIComponent(match.slug)
const editorialImage = '/editorial/india-election-desk.webp'

export function HomeContent({ featured, matches, categories, locale, search }: {
  featured: PublicComparison | null; matches: PublicComparison[]; categories: Category[]; locale: string; search?: string
}) {
  return (
    <>
      <section className="lead-story">
        <div className="lead-copy">
          <p className="section-label"><span /> The public pulse</p>
          <h1>India’s<br /> Voting Desk</h1>
          <p>Explore the matchups shaping India’s conversation and see where the public stands.</p>
          {featured && <Link className="button button-primary" href={matchupHref(featured)}>View featured matchup</Link>}
        </div>
        <div className="lead-art">
          <Image src={editorialImage} alt="An ink-marked voter’s finger with the Indian flag" width={1200} height={800}
            priority sizes="(max-width: 670px) 100vw, 55vw" />
        </div>
      </section>
      {featured && !search && (
        <section className="featured-section" aria-labelledby="featured-poll">
          <div className="section-top">
            <div><p className="section-label"><span /> Featured matchup</p>
              <h2 id="featured-poll"><Link href={matchupHref(featured)}>{featured.title}</Link></h2></div>
            <Link className="text-link" href={matchupHref(featured)}>Matchup details</Link>
          </div>
          <PollBoard match={featured} locale={locale} action={<div className="board-notice">Voting opens in a future release.</div>} />
        </section>
      )}
      <section className="catalog" aria-labelledby="browse-polls">
        <div className="section-top">
          <div><p className="section-label"><span /> Explore</p><h2 id="browse-polls">Browse matchups</h2></div>
          <form action="/" className="search-form">
            <label className="sr-only" htmlFor="matchup-search">Search matchups</label>
            <input id="matchup-search" name="q" type="search" placeholder="Search matchups" defaultValue={search} maxLength={100} />
            <button className="button" type="submit">Search</button>
          </form>
        </div>
        <nav className="category-links" aria-label="Categories">
          {categories.map((category) => <Link key={category.id} href={categoryHref(category.slug)}>{category.name}</Link>)}
        </nav>
        <MatchupList matches={matches} />
      </section>
    </>
  )
}

export function MatchupList({ matches }: { matches: PublicComparison[] }) {
  if (!matches.length) return <p className="empty-state">No published matchups found.</p>
  return <ul className="match-list">
    {matches.map((match) => (
      <li key={match.id}>
        <Link href={matchupHref(match)}>
          <span>{match.category.name}</span><strong>{match.title}</strong><p>{match.description}</p>
        </Link>
      </li>
    ))}
  </ul>
}

export function MatchupDetail({ match, locale }: { match: PublicComparison; locale: string }) {
  return (
    <article className="match-detail">
      <nav aria-label="Breadcrumbs" className="breadcrumbs">
        <Link href="/">Matchups</Link><span aria-hidden="true">/</span>
        <Link href={categoryHref(match.category.slug)}>{match.category.name}</Link>
      </nav>
      <header className="match-head">
        <p className="section-label"><span /> Community poll</p>
        <h1>{match.title}</h1>
        <p>{match.description}</p>
        <p className="closing-meta">Scheduled close <time dateTime={match.votingEndsAt.toISOString()}>
          {new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(match.votingEndsAt)} IST
        </time></p>
      </header>
      <PollBoard match={match} locale={locale} action={<div className="board-notice">Voting opens in a future release.</div>} />
      <ShareMatchup title={match.title} />
      <section className="candidate-context" aria-labelledby="compare-candidates">
        <div className="context-heading">
          <h2 id="compare-candidates">Compare the candidates</h2>
          <Image src="/editorial/india-polling-day.webp" alt="Residents queueing outside an Indian polling hall"
            width={1000} height={666} sizes="(max-width: 670px) 55vw, 300px" />
        </div>
        <div className="context-grid">
          {match.candidates.map((candidate) => (
            <article key={candidate.id} className="context-card">
              <h3>{candidate.name}</h3>
              <p>{candidate.introduction}</p>
              {candidate.description !== candidate.introduction && <p>{candidate.description}</p>}
              {candidate.stats.map((stat) => (
                <div className="stat" key={stat.key}>
                  <label htmlFor={candidate.id + '-' + stat.key}>{stat.label}<strong>{stat.value}</strong></label>
                  <meter id={candidate.id + '-' + stat.key} min={0} max={stat.max} value={stat.value} />
                </div>
              ))}
              {candidate.sections.map((section) => (
                <section key={section.key}><h4>{section.title}</h4><p>{section.content}</p></section>
              ))}
            </article>
          ))}
        </div>
      </section>
    </article>
  )
}
