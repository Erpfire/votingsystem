import { eq, inArray } from 'drizzle-orm'
import {
  adminAuditLogs, contestants, contestantTranslations,
  createDatabase, emailVerificationTokens, findAccountByEmail, hashPassword,
  issueVerificationToken, users,
} from '../src'

export async function deleteTestAccount(email: string) {
  const { db, pool } = createDatabase()
  try {
    await db.delete(emailVerificationTokens).where(eq(emailVerificationTokens.email, email))
    await db.delete(users).where(eq(users.email, email))
  } finally {
    await pool.end()
  }
}

export async function getTestAccount(email: string) {
  const { db, pool } = createDatabase()
  try {
    return await findAccountByEmail(db, email)
  } finally {
    await pool.end()
  }
}

export async function expireTestVerification(email: string) {
  const { db, pool } = createDatabase()
  try {
    const token = await issueVerificationToken(db, email)
    await db.update(emailVerificationTokens).set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(emailVerificationTokens.email, email))
    return token
  } finally {
    await pool.end()
  }
}

export async function createTestAdmin(email: string, password: string) {
  const { db, pool } = createDatabase()
  try {
    await db.insert(users).values({
      email, name: 'Phase 1 Test Admin', role: 'ADMIN',
      passwordHash: await hashPassword(password), emailVerifiedAt: new Date(),
    })
  } finally {
    await pool.end()
  }
}

export async function suspendTestAccount(email: string) {
  const { db, pool } = createDatabase()
  try {
    await db.update(users).set({ status: 'SUSPENDED' }).where(eq(users.email, email))
  } finally {
    await pool.end()
  }
}

export async function deleteTestContent(ids: string[]) {
  if (!ids.length) return
  const { db, pool } = createDatabase()
  try {
    await db.transaction(async (tx) => {
      await tx.delete(adminAuditLogs).where(inArray(adminAuditLogs.entityId, ids))
      await tx.delete(contestantTranslations).where(inArray(contestantTranslations.contestantId, ids))
      await tx.delete(contestants).where(inArray(contestants.id, ids))
    })
  } finally {
    await pool.end()
  }
}
