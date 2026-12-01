import type { Metadata } from 'next'
import Link from 'next/link'
import { AccountForm } from '../../components/account-form'
import { register } from '../auth-actions'

export const metadata: Metadata = { title: 'Create an account' }

export default function Register() {
  return (
    <section className="account-panel">
      <h1>Create an account</h1>
      <p>Enter your email address to receive a link and finish setting up your account.</p>
      <AccountForm action={register} label="Send verification link">
        <label>Email <input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
      </AccountForm>
      <p className="account-note"><Link href="/sign-in">Sign in</Link></p>
    </section>
  )
}
