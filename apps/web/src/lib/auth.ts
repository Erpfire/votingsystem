import { cache } from 'react'
import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { z } from 'zod'
import { activeAccount, authenticateAccount } from '@voting/database'
import { loginInput } from '@voting/validation'
import { getDatabase } from './database'
import { allowLoginAttempt } from './verification-queue'

const accountId = z.uuid()

export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  secret: z.string().min(32).parse(process.env.AUTH_SECRET),
  session: { strategy: 'jwt', maxAge: 24 * 60 * 60 },
  pages: { signIn: '/sign-in' },
  providers: [
    Credentials({
      credentials: { email: { label: 'Email', type: 'email' }, password: { label: 'Password', type: 'password' } },
      async authorize(credentials) {
        const result = loginInput.safeParse(credentials)
        if (!result.success || !await allowLoginAttempt(result.data.email)) return null
        return authenticateAccount(getDatabase(), result.data.email, result.data.password)
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      const result = accountId.safeParse(token.sub)
      if (result.success) session.user.id = result.data
      return session
    },
  },
}))

export const getCurrentAccount = cache(async () => {
  const session = await auth()
  const id = accountId.safeParse(session?.user?.id)
  return id.success ? activeAccount(getDatabase(), id.data) : null
})
