import Image from 'next/image'
import Link from 'next/link'
import { pollIsOpen, type PublicComparison } from '@voting/database'
import { categoryPath, deskCopy, homePath, matchupPath } from '@voting/i18n'
import type { ReactNode } from 'react'
import { PollBoard } from './poll-board'
import { PollCountdown } from './poll-countdown'
import { ShareMatchup } from './share-matchup'

type Category = PublicComparison['category']
const matchupHref = (locale: string, match: PublicComparison) => matchupPath(locale, match.category.slug, match.slug)
const editorialImage = '/editorial/india-election-desk.webp'

export function HomeContent({ featured, matches, categories, locale, search, languageLinks, pollBoard }: {
  featured: PublicComparison | null; matches: PublicComparison[]; categories: Category[]; locale: string; search?: string; languageLinks?: ReactNode; pollBoard?: ReactNode
}) {
  const copy = deskCopy(locale)
  const today = new Date()
  const dateParts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(today).map(({ type, value }) => [type, Number(value)]))
  const dayNumber = Date.UTC(dateParts.year, dateParts.month - 1, dateParts.day) / 86_400_000
  const dailyOpen = matches.filter((match) => pollIsOpen(match, today) && match.id !== featured?.id)
  const start = dailyOpen.length ? dayNumber % dailyOpen.length : 0
  const daily = [...dailyOpen.slice(start), ...dailyOpen.slice(0, start)].slice(0, 3)
  return (
    <>
      {languageLinks}
      <section className="lead-story">
        <div className="lead-copy">
          <p className="section-label"><span /> {copy.pulse}</p>
          <h1>{copy.country}<br /> {copy.desk}</h1>
          <p>{copy.lead}</p>
          {featured && <Link className="button button-primary" href={matchupHref(locale, featured)}>{copy.openFeatured}</Link>}
        </div>
        <div className="lead-art">
          <Image src={editorialImage} alt="An ink-marked voter’s finger with the Indian flag" width={1200} height={800}
            priority sizes="(max-width: 670px) 100vw, 55vw" />
        </div>
      </section>
      {featured && !search && (
        <section className="featured-section" aria-labelledby="featured-poll">
          <div className="section-top">
            <div><p className="section-label"><span /> {copy.featured}</p>
              <h2 id="featured-poll"><Link href={matchupHref(locale, featured)}>{featured.title}</Link></h2></div>
            <Link className="text-link" href={matchupHref(locale, featured)}>{copy.details}</Link>
          </div>
          {pollBoard ?? <PollBoard match={featured} locale={locale} copy={copy} />}
        </section>
      )}
      {!search && daily.length > 0 && <section className="catalog" aria-labelledby="today-polls">
        <div className="section-top"><h2 id="today-polls">{copy.today}</h2></div>
        <MatchupList matches={daily} locale={locale} />
      </section>}
      <section className="catalog" aria-labelledby="browse-polls">
        <div className="section-top">
          <div><p className="section-label"><span /> {copy.explore}</p><h2 id="browse-polls">{copy.browse}</h2></div>
          <form action={homePath(locale)} className="search-form">
            <label className="sr-only" htmlFor="matchup-search">{copy.searchMatchups}</label>
            <input id="matchup-search" name="q" type="search" placeholder={copy.searchMatchups} defaultValue={search} maxLength={100} />
            <button className="button" type="submit">{copy.search}</button>
          </form>
        </div>
        <nav className="category-links" aria-label={copy.categories}>
          {categories.map((category) => <Link key={category.id} href={categoryPath(locale, category.slug)}>{category.name}</Link>)}
        </nav>
        <MatchupList matches={matches} locale={locale} />
      </section>
    </>
  )
}

export function MatchupList({ matches, locale }: { matches: PublicComparison[]; locale: string }) {
  if (!matches.length) return <p className="empty-state">{deskCopy(locale).empty}</p>
  return <ul className="match-list">
    {matches.map((match) => (
      <li key={match.id}>
        <Link href={matchupHref(locale, match)}>
          <span>{match.category.name}</span><strong>{match.title}</strong><p>{match.description}</p>
        </Link>
      </li>
    ))}
  </ul>
}

export function MatchupDetail({ match, locale, languageLinks, pollBoard, related, discussion }: {
  match: PublicComparison; locale: string; languageLinks?: ReactNode; pollBoard?: ReactNode; related?: PublicComparison[]; discussion?: ReactNode
}) {
  const copy = deskCopy(locale)
  return (
    <article className="match-detail">
      {languageLinks}
      <nav aria-label={copy.breadcrumbs} className="breadcrumbs">
        <Link href={homePath(locale)}>{copy.matchups}</Link><span aria-hidden="true">/</span>
        <Link href={categoryPath(locale, match.category.slug)}>{match.category.name}</Link>
      </nav>
      <header className="match-head">
        <p className="section-label"><span /> {copy.poll}</p>
        <h1>{match.title}</h1>
        <p>{match.description}</p>
        <p className="closing-meta">{copy.scheduledClose} <time dateTime={match.votingEndsAt.toISOString()}>
          {new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(match.votingEndsAt)} IST
        </time></p>
        {match.votingStatus === 'OPEN' && <PollCountdown end={match.votingEndsAt.getTime()}
          label={copy.closeCountdown} dayLabel={copy.daysLeft} locale={locale} />}
      </header>
      {pollBoard ?? <PollBoard match={match} locale={locale} copy={copy} />}
      <ShareMatchup title={match.title} label={copy.share} copied={copy.copied} />
      <section className="candidate-context" aria-labelledby="compare-candidates">
        <div className="context-heading">
          <h2 id="compare-candidates">{copy.compare}</h2>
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
                  <label htmlFor={candidate.id + '-' + stat.key}>{stat.key === 'lok-sabha-terms' ? copy.terms : stat.label}<strong>{stat.value}</strong></label>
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
      {discussion}
      {related?.length ? <section className="catalog" aria-labelledby="more-matchups">
        <div className="section-top"><h2 id="more-matchups">{copy.related}</h2>
          <Link className="button" href={matchupHref(locale, related[0])}>{copy.next}</Link></div>
        <MatchupList matches={related} locale={locale} />
      </section> : null}
    </article>
  )
}
