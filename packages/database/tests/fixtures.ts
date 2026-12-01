import { randomUUID } from 'node:crypto'
import { eq, inArray } from 'drizzle-orm'
import {
  adminAuditLogs, comparisons, comparisonContestants, comparisonTranslations, comparisonPageViews, matchupSuggestions, contestants, contestantTranslations,
  outboxEvents, castVote, comments, matchupPrizeWinners, stateVoteAggregates, voteAggregates, votes, voteBatches, reconciliationAlerts, defaultLocale, featuredComparison, saveComparison,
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

export async function createTestAdmin(email: string, password: string, role: 'ADMIN' | 'USER' = 'ADMIN') {
  const { db, pool } = createDatabase()
  try {
    await db.insert(users).values({
      email, name: role === 'ADMIN' ? 'Phase 1 Test Admin' : 'Test Voter', role,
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

type TestPolicy = (typeof comparisons.$inferSelect)['votingPolicy']

export async function createTestPoll(policy: TestPolicy = 'ONE_PER_SESSION') {
  const { db, pool } = createDatabase()
  const slug = 'test-poll-' + randomUUID()
  try {
    const locale = await defaultLocale(db)
    const launch = await featuredComparison(db, locale.id)
    if (!launch) throw new Error('Launch matchup must be seeded.')
    const account = await findAccountByEmail(db, process.env.BOOTSTRAP_ADMIN_EMAIL!.trim().toLowerCase())
    if (!account) throw new Error('Bootstrap admin must be seeded.')
    const contestantIds = launch.candidates.map(({ id }) => id)
    const id = await saveComparison(db, {
      categoryId: launch.category.id, contestantIds, slug, title: 'Voting test matchup',
      description: 'An isolated matchup for automated testing.', status: 'PUBLISHED', votingStatus: 'OPEN',
      votingPolicy: policy, votingPolicyConfig: {}, votingStartsAt: new Date(Date.now() - 60_000),
      votingEndsAt: new Date(Date.now() + 3_600_000), prizePoolEnabled: false, isFeatured: false,
    }, { actorId: account.id, languageId: locale.id })
    return { id: id!, path: '/' + locale.code + '/' + launch.category.slug + '/' + slug, slug, contestantIds, categoryId: launch.category.id }
  } finally {
    await pool.end()
  }
}

export async function deleteTestPoll(id: string) {
  const { db, pool } = createDatabase()
  try {
    await db.transaction(async (tx) => {
      const prizeRows = await tx.delete(matchupPrizeWinners).where(eq(matchupPrizeWinners.comparisonId, id)).returning({ id: matchupPrizeWinners.id })
      const commentRows = await tx.delete(comments).where(eq(comments.comparisonId, id)).returning({ id: comments.id })
      const moderationIds = [...prizeRows, ...commentRows].map(({ id }) => id)
      if (moderationIds.length) await tx.delete(adminAuditLogs).where(inArray(adminAuditLogs.entityId, moderationIds))
      const batches = await tx.delete(voteBatches).where(eq(voteBatches.comparisonId, id)).returning({ id: voteBatches.id })
      if (batches.length) await tx.delete(adminAuditLogs).where(inArray(adminAuditLogs.entityId, batches.map(({ id }) => id)))
      await tx.delete(reconciliationAlerts).where(eq(reconciliationAlerts.comparisonId, id))
      await tx.delete(outboxEvents).where(eq(outboxEvents.comparisonId, id))
      await tx.delete(stateVoteAggregates).where(eq(stateVoteAggregates.comparisonId, id))
      await tx.delete(votes).where(eq(votes.comparisonId, id))
      await tx.delete(voteAggregates).where(eq(voteAggregates.comparisonId, id))
      await tx.delete(comparisonPageViews).where(eq(comparisonPageViews.comparisonId, id))
      await tx.delete(comparisonContestants).where(eq(comparisonContestants.comparisonId, id))
      await tx.delete(comparisonTranslations).where(eq(comparisonTranslations.comparisonId, id))
      await tx.delete(adminAuditLogs).where(eq(adminAuditLogs.entityId, id))
      await tx.delete(comparisons).where(eq(comparisons.id, id))
    })
  } finally {
    await pool.end()
  }
}

export async function seedVerifiedVoteForTest(email: string, comparisonId: string, contestantId: string) {
  const { db, pool } = createDatabase()
  try {
    const voter = await findAccountByEmail(db, email)
    if (!voter) throw new Error('Seed the voter first.')
    await castVote(db, { userId: voter.id, comparisonId, contestantId, stateCode: 'MH', idempotencyKey: randomUUID() })
  } finally {
    await pool.end()
  }
}

export async function removeTestSuggestions(email: string) {
  const { db, pool } = createDatabase()
  try {
    await db.transaction(async (tx) => {
      const account = await findAccountByEmail(tx, email)
      if (!account) return
      const removed = await tx.delete(matchupSuggestions).where(eq(matchupSuggestions.userId, account.id))
        .returning({ id: matchupSuggestions.id })
      if (removed.length) await tx.delete(adminAuditLogs).where(inArray(adminAuditLogs.entityId, removed.map(({ id }) => id)))
    })
  } finally {
    await pool.end()
  }
}
