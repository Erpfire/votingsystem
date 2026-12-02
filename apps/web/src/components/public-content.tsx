import Image from 'next/image'
import Link from 'next/link'
import { type PublicComparison } from '@voting/database'
import { builderCopy, categoryPath, deskCopy, homePath, matchupPath } from '@voting/i18n'
import type { ReactNode } from 'react'
import { PollBoard } from './poll-board'
import { PollCountdown } from './poll-countdown'
import { ShareMatchup } from './share-matchup'

type Category = PublicComparison['category']
const matchupHref = (locale: string, match: PublicComparison) => matchupPath(locale, match.category.slug, match.slug)
const editorialImage = '/editorial/india-election-desk.webp'

export function HomeContent({ featured, matches, categories, locale, search, languageLinks, pollBoard, dailySection }: {
  featured: PublicComparison | null; matches: PublicComparison[]; categories: Category[]; locale: string; search?: string; languageLinks?: ReactNode; pollBoard?: ReactNode; dailySection?: ReactNode
}) {
  const copy = deskCopy(locale)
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
          <Image src={editorialImage} alt={copy.heroAlt} width={1200} height={800}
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
      {dailySection}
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
          <Link href={homePath(locale) + '/build'}>{builderCopy(locale).title}</Link>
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

export function MatchupDetail({ match, locale, languageLinks, pollBoard, related, discussion, submittedBy, dailyLink }: {
  match: PublicComparison; locale: string; languageLinks?: ReactNode; pollBoard?: ReactNode; related?: PublicComparison[]; discussion?: ReactNode; submittedBy?: string; dailyLink?: ReactNode
}) {
  const copy = deskCopy(locale)
  return (
    <article className="match-detail">
      {languageLinks}
      <nav aria-label={copy.breadcrumbs} className="breadcrumbs">
        <Link href={homePath(locale)}>{copy.matchups}</Link><span aria-hidden="true">/</span>
        <Link href={categoryPath(locale, match.category.slug)}>{match.category.name}</Link>
      </nav>
      <header className="match-head political-match-head">
        <div className="political-match-copy">
          <p className="section-label"><span /> {copy.poll}</p>
          <h1>{match.title}</h1>
          <p>{match.description}</p>
          {submittedBy && <p className="suggested-by">{builderCopy(locale).suggestion} <strong>@{submittedBy}</strong></p>}
          <p className="closing-meta">{copy.scheduledClose} <time dateTime={match.votingEndsAt.toISOString()}>
            {new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(match.votingEndsAt)} IST
          </time></p>
          {match.votingStatus === 'OPEN' && <PollCountdown end={match.votingEndsAt.getTime()}
            label={copy.closeCountdown} dayLabel={copy.daysLeft} locale={locale} />}
        </div>
        <div className="political-match-art">
          <Image src="/editorial/parliament-tricolor.webp" alt="" width={1040} height={695}
            sizes="(max-width: 669px) 100vw, (max-width: 1080px) 31vw, 330px" />
        </div>
      </header>
      {pollBoard ?? <PollBoard match={match} locale={locale} copy={copy} />}
      <div className="builder-actions"><ShareMatchup title={match.title} label={copy.share} copied={copy.copied} />{dailyLink}</div>
      <section className="candidate-context" aria-labelledby="compare-candidates">
        <div className="context-heading">
          <h2 id="compare-candidates">{copy.compare}</h2>
          <Image src="/editorial/india-polling-day.webp" alt={copy.pollAlt}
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
