import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { hasRole } from '@voting/database'
import { getCurrentAccount } from '../../lib/auth'

export const metadata: Metadata = { title: 'Admin area', robots: { index: false, follow: false } }

export default async function Admin() {
  const account = await getCurrentAccount()
  if (!account) redirect('/sign-in')
  if (!hasRole(account, ['ADMIN', 'SUPER_ADMIN', 'EDITOR', 'MODERATOR'])) redirect('/account?admin=denied')

  return (
    <section className="account-panel">
      <h1>Admin area</h1>
      <p>Signed in as <strong>{account.name}</strong>.</p>
      <nav className="admin-nav" aria-label="Content management">
        {account.role !== 'MODERATOR' && <>
        <Link className="button" href="/admin/categories">Categories</Link>
        <Link className="button" href="/admin/contestants">Contestants</Link>
        <Link className="button" href="/admin/comparisons">Matchups</Link>
        {account.role !== 'EDITOR' && <Link className="button" href="/admin/languages">Languages</Link>}
        <Link className="button" href="/admin/translations">Translations</Link>
        </>}
        {account.role !== 'EDITOR' && <Link className="button" href="/admin/moderation">Moderation</Link>}
        {hasRole(account, ['ADMIN', 'SUPER_ADMIN']) && <>
          <Link className="button" href="/admin/vote-batches">Offline vote batches</Link>
          <Link className="button" href="/admin/reconciliation">Vote reconciliation</Link>
          <Link className="button" href="/admin/prizes">Prize payouts</Link>
          <Link className="button" href="/admin/analytics">Desk analytics</Link>
          <Link className="button" href="/admin/suggestions">Matchup suggestions</Link>
        </>}
      </nav>
      <p className="account-note"><Link href="/account">Your account</Link></p>
    </section>
  )
}
