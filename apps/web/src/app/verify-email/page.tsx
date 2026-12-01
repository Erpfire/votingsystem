import type { Metadata } from 'next'
import Link from 'next/link'
import { verificationEmail } from '@voting/database'
import { verificationToken } from '@voting/validation'
import { AccountForm } from '../../components/account-form'
import { getDatabase } from '../../lib/database'
import { verifyEmail } from '../auth-actions'

export const metadata: Metadata = { title: 'Verify email', robots: { index: false, follow: false } }

export default async function VerifyEmail({ searchParams }: {
  searchParams: Promise<{ token?: string }>
}) {
  const token = verificationToken.safeParse((await searchParams).token)
  const pending = token.success && await verificationEmail(getDatabase(), token.data)

  return (
    <section className="account-panel">
      <h1>Verify email</h1>
      {pending && token.success ? (
        <>
          <p>Confirm your email and set a password for <strong>{pending.email}</strong>.</p>
          <AccountForm action={verifyEmail} label="Verify and create account">
            <input type="hidden" name="token" value={token.data} />
            <label>Name <input name="name" autoComplete="name" maxLength={100} required /></label>
            <div className="field-with-hint">
              <label>
                Password
                <input type="password" name="password" autoComplete="new-password" minLength={12} maxLength={128} aria-describedby="password-hint" required />
              </label>
              <p id="password-hint">Use at least 12 characters.</p>
            </div>
          </AccountForm>
        </>
      ) : (
        <>
          <p>This verification link is invalid, has expired, or has already been used.</p>
          <p className="account-note"><Link href="/register">Request a new verification link</Link></p>
        </>
      )}
    </section>
  )
}
