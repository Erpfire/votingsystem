import { BrowserReminder } from '@/components/browser-reminder'
import { browserReminderKey } from '@/lib/browser-reminders'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { voterActivity } from '@voting/database'
import { dailyCopy, deskCopy, homePath } from '@voting/i18n'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase } from '@/lib/database'
import { getLocale } from '@/lib/localization'
import { voterHash } from '@/lib/voter-session'

export const metadata = { title: 'My picks', robots: { index: false, follow: false } }

export default async function Picks({ params }: { params: Promise<{ locale: string }> }) {
  const [locale, account, visitorHash] = await Promise.all([getLocale((await params).locale), getCurrentAccount(), voterHash()])
  if (!locale) notFound()
  const copy = dailyCopy(locale.code)
  const labels = deskCopy(locale.code)
  const { prediction, history } = await voterActivity(getDatabase(), { userId: account?.id, visitorHash }, locale.id, locale.code)
  return <section className="match-detail">
    <header className="match-head"><h1>{copy.picks}</h1><Link className="button" href={homePath(locale.code)}>{labels.matchups}</Link></header>
    <section className="context-card">
      <h2>{copy.accuracy}</h2>
      {prediction.decided ? <p className="daily-progress">
        <strong>{new Intl.NumberFormat(locale.code, { style: 'percent', maximumFractionDigits: 1 }).format(prediction.correct / prediction.decided)}</strong>
        {' · '}{prediction.correct} {copy.settled} {prediction.decided} {copy.decided}
      </p> : <p>{copy.awaiting}</p>}
    </section>
    <BrowserReminder locale={locale.code} publicKey={browserReminderKey()} />
    <section className="catalog">
      <h2>{copy.history}</h2>
      {!history.length && <p className="empty-state">{copy.empty}</p>}
      <ul className="suggestion-list">{history.map((entry) => <li key={entry.id} className="context-card">
        <h3>{entry.href ? <Link href={entry.href}>{entry.title}</Link> : entry.title ?? labels.matchup}</h3>
        <p>{copy.vote} · {entry.contestantName ?? '—'} · {copy[entry.result]}</p>
      </li>)}</ul>
    </section>
  </section>
}
