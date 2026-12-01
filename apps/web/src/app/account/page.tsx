import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { hasRole, selectStates, voterDashboard } from '@voting/database'
import { getCurrentAccount } from '../../lib/auth'
import { VoterPreferences } from '@/components/voter-preferences'
import { getDatabase, getDefaultLocale } from '@/lib/database'
import { logout } from '../auth-actions'

export const metadata: Metadata = { title: 'Your account', robots: { index: false, follow: false } }

export default async function Account({ searchParams }: { searchParams: Promise<{ admin?: string }> }) {
  const account = await getCurrentAccount()
  if (!account) redirect('/sign-in')
  const { admin } = await searchParams
  const db = getDatabase()
  const locale = await getDefaultLocale()
  const [states, profile] = await Promise.all([selectStates(db), voterDashboard(db, account.id, locale.id, locale.code)])
  const accuracy = profile.prediction.decided
    ? Math.round(profile.prediction.correct * 100 / profile.prediction.decided) : null

  return (
    <div className="profile-layout">
    <section className="account-panel">
      <h1>Your account</h1>
      <p>Signed in as <strong>{account.name}</strong>.</p>
      {admin === 'denied' && <p className="form-error" role="alert">Your account cannot access the admin area.</p>}
      {hasRole(account, ['ADMIN', 'SUPER_ADMIN', 'EDITOR', 'MODERATOR']) && (
        <p className="account-note"><Link href="/admin">Open admin area</Link></p>
      )}
      <VoterPreferences states={states} current={profile.defaultStateCode ?? null} emailOptIn={profile.emailOptIn ?? false}
        dailyReminderOptIn={profile.dailyReminderOptIn ?? false} />
      <form action={logout} className="account-form">
        <button className="button" type="submit">Sign out</button>
      </form>
    </section>
    <div className="profile-records">
      <section className="admin-editor">
        <h2>Voting history</h2>
        {accuracy === null ? <p>Prediction accuracy appears after a matchup you voted in has a winner.</p> :
          <p><strong>{accuracy}%</strong> prediction accuracy · {profile.prediction.correct} of {profile.prediction.decided}</p>}
        {profile.history.length ? <ul className="batch-release-list">{profile.history.map((vote) =>
          <li key={vote.id}>{vote.href ? <Link href={vote.href} className="text-link">{vote.title}</Link> : (vote.title ?? 'Matchup')}
            <span>{vote.contestantName ?? 'Candidate'} · {vote.state}</span><span>{vote.result}</span></li>
        )}</ul> : <p>Your votes will appear here.</p>}
      </section>
      <section className="admin-editor">
        <h2>Prize claims</h2>
        {profile.prizes.length ? <ul className="batch-release-list">{profile.prizes.map((prize) =>
          <li key={prize.id}><strong>{prize.title ?? 'Matchup'}</strong>
            <span>₹{prize.amount} · {prize.status.toLowerCase()}</span><code>{prize.claimCode}</code></li>
        )}</ul> : <p>Your claim codes will appear here if you win a prize.</p>}
      </section>
    </div>
    </div>
  )
}
