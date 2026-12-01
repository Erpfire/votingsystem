import { createHash, randomBytes } from 'node:crypto'
import { hash, verify, argon2id } from 'argon2'
import { and, eq, gt, lte, sql } from 'drizzle-orm'
import { verificationLifetimeMs } from '@voting/shared'
import type { Database } from './index'
import { emailVerificationTokens, users } from './schema'

type AccountReader = Pick<Database, 'query'>

const digest = (token: string) => createHash('sha256').update(token).digest('hex')

export function hashPassword(password: string) {
  return hash(password, { type: argon2id })
}

export async function issueVerificationToken(db: Database, email: string) {
  const token = randomBytes(32).toString('hex')
  await db.transaction(async (tx) => {
    await tx.delete(emailVerificationTokens).where(lte(emailVerificationTokens.expiresAt, sql`now()`))
    await tx.insert(emailVerificationTokens).values({
      email,
      digest: digest(token),
      expiresAt: new Date(Date.now() + verificationLifetimeMs),
    })
  })
  return token
}

export function verificationEmail(db: AccountReader, token: string) {
  return db.query.emailVerificationTokens.findFirst({
    columns: { email: true },
    where: and(eq(emailVerificationTokens.digest, digest(token)), gt(emailVerificationTokens.expiresAt, sql`now()`)),
  })
}

export async function completeRegistration(db: Database, input: { token: string; name: string; password: string }) {
  const pending = await verificationEmail(db, input.token)
  if (!pending) return false

  const passwordHash = await hashPassword(input.password)
  return db.transaction(async (tx) => {
    if (!await verificationEmail(tx, input.token)) return false

    const [account] = await tx.insert(users).values({
      email: pending.email,
      emailVerifiedAt: new Date(),
      name: input.name,
      passwordHash,
    }).onConflictDoNothing({ target: users.email }).returning({ id: users.id })
    if (!account) return false

    await tx.delete(emailVerificationTokens).where(eq(emailVerificationTokens.email, pending.email))
    return true
  })
}

export function findAccountByEmail(db: AccountReader, email: string) {
  return db.query.users.findFirst({ where: eq(users.email, email) })
}

export async function authenticateAccount(db: Database, email: string, password: string) {
  const user = await findAccountByEmail(db, email)
  // Run verification for unknown accounts too, so a password timing difference does not reveal them.
  const matches = await verify(user?.passwordHash ?? await dummyPasswordHash(), password)
  if (!user?.passwordHash || !matches || !user.emailVerifiedAt || user.status !== 'ACTIVE') return null
  return { id: user.id, name: user.name, email: user.email }
}

let dummyHash: Promise<string> | undefined
function dummyPasswordHash() {
  dummyHash ??= hashPassword(randomBytes(32).toString('hex'))
  return dummyHash
}

export type UserRole = (typeof users.$inferSelect)['role']

export async function activeAccount(db: Database, id: string) {
  const user = await db.query.users.findFirst({
    columns: { id: true, name: true, role: true },
    where: and(eq(users.id, id), eq(users.status, 'ACTIVE'), sql`${users.emailVerifiedAt} IS NOT NULL`),
  })
  return user ?? null
}

export function hasRole(account: { role: UserRole } | null, allowed: readonly UserRole[]) {
  return account !== null && allowed.includes(account.role)
}
