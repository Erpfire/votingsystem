'use server'

import { AuthError } from 'next-auth'
import { redirect } from 'next/navigation'
import { completeRegistration } from '@voting/database'
import { emailAddress, loginInput, verificationInput } from '@voting/validation'
import { signIn, signOut } from '../lib/auth'
import { getDatabase } from '../lib/database'
import { requestVerification } from '../lib/verification-queue'

type ActionState = { error?: string; success?: string }

export async function register(_state: ActionState, data: FormData): Promise<ActionState> {
  const email = emailAddress.safeParse(data.get('email'))
  if (!email.success) return { error: 'Enter a valid email address.' }

  try {
    await requestVerification(email.data)
  } catch {
    return { error: 'We could not queue your email. Please try again.' }
  }

  return { success: 'If this address can be registered, a verification link will arrive shortly.' }
}

export async function verifyEmail(_state: ActionState, data: FormData): Promise<ActionState> {
  const input = verificationInput.safeParse(Object.fromEntries(data))
  if (!input.success) return { error: 'Enter your name and a password of 12 to 128 characters.' }
  if (!await completeRegistration(getDatabase(), input.data)) {
    return { error: 'This verification link has expired or has already been used. Request a new link.' }
  }
  redirect('/sign-in?verified=1')
}

export async function login(_state: ActionState, data: FormData): Promise<ActionState> {
  const input = loginInput.safeParse(Object.fromEntries(data))
  if (!input.success) return { error: 'Enter a valid email address and password.' }

  try {
    await signIn('credentials', { ...input.data, redirectTo: '/account' })
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: 'Sign-in failed. Check your credentials and verify your email before signing in.' }
    }
    throw error
  }

  return {}
}

export async function logout() {
  await signOut({ redirectTo: '/' })
}
