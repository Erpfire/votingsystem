import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { hasRole } from '@voting/database'
import { getCurrentAccount } from '../../lib/auth'
import { logout } from '../auth-actions'

export const metadata: Metadata = { title: 'Your account', robots: { index: false, follow: false } }

export default async function Account({ searchParams }: { searchParams: Promise<{ admin?: string }> }) {
  const account = await getCurrentAccount()
  if (!account) redirect('/sign-in')
  const { admin } = await searchParams

  return (
    <section className="account-panel">
      <h1>Your account</h1>
      <p>Signed in as <strong>{account.name}</strong>.</p>
      {admin === 'denied' && <p className="form-error" role="alert">Your account cannot access the admin area.</p>}
      {hasRole(account, ['ADMIN', 'SUPER_ADMIN', 'EDITOR']) && (
        <p className="account-note"><Link href="/admin">Open admin area</Link></p>
      )}
      <form action={logout} className="account-form">
        <button className="button" type="submit">Sign out</button>
      </form>
    </section>
  )
}
