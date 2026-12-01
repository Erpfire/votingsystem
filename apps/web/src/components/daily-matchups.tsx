import { BrowserReminder } from './browser-reminder'
import { browserReminderKey } from '@/lib/browser-reminders'
import Link from 'next/link'
import { dailyCopy, deskCopy, homePath, matchupPath } from '@voting/i18n'
import type { DailyLineup } from '@/lib/daily-lineup'
import { ShareMatchup } from './share-matchup'

export function DailyMatchups({ items, locale }: { items: DailyLineup; locale: string }) {
  if (!items.length) return null
  const copy = dailyCopy(locale)
  const labels = deskCopy(locale)
  const count = items.filter(({ voted }) => voted).length
  return <section className="catalog" aria-labelledby="today-polls">
    <div className="section-top">
      <div><h2 id="today-polls">{labels.today}</h2><p className="daily-progress">
        {copy.progress.replace('{count}', String(count)).replace('{total}', String(items.length))}
      </p></div>
      <Link className="button" href={homePath(locale) + '/picks'}>{copy.picks}</Link>
    </div>
    <ul className="match-list">{items.map(({ match, voted }) => <li key={match.id}>
      <Link prefetch={false} href={matchupPath(locale, match.category.slug, match.slug) + '?daily=1'}>
        <span>{voted ? copy.voted : match.category.name}</span>
        <strong>{match.title}</strong><p>{match.description}</p>
      </Link>
    </li>)}</ul>
    {count === items.length && <div className="context-card daily-complete">
      <div><h3>{copy.complete}</h3><p>{copy.invite}</p></div>
      <div className="builder-actions">
        <ShareMatchup title={labels.today} label={copy.challenge} copied={labels.copied} path={homePath(locale) + '#today-polls'} />
        <Link className="button" href="#browse-polls">{copy.keepVoting}</Link>
        <Link className="button" href="/account">{copy.remind}</Link>
        <BrowserReminder locale={locale} publicKey={browserReminderKey()} />
      </div>
    </div>}
  </section>
}
