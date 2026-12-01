import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AccountForm } from '../../components/account-form'
import { getCurrentAccount } from '../../lib/auth'
import { login } from '../auth-actions'

export const metadata: Metadata = { title: 'Sign in' }

export default async function SignIn({ searchParams }: {
  searchParams: Promise<{ verified?: string }>
}) {
  if (await getCurrentAccount()) redirect('/account')
  const { verified } = await searchParams

  return (
    <section className="account-panel">
      <h1>Sign in</h1>
      {verified === '1' && <p className="form-success" role="status">Email verified. You can now sign in.</p>}
      <AccountForm action={login} label="Sign in">
        <label>Email <input type="email" name="email" autoComplete="username" maxLength={254} required /></label>
        <label>Password <input type="password" name="password" autoComplete="current-password" maxLength={128} required /></label>
      </AccountForm>
      <p className="account-note"><Link href="/register">Create an account</Link></p>
    </section>
  )
}
