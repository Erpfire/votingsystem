import { and, asc, desc, eq, gte, ne, sql } from 'drizzle-orm'
import type { ModerationAction, NewComment } from '@voting/validation'
import type { Database } from './index'
import { ContentConflict } from './content'
import { votingInfo } from './online-voting'
import {
  adminAuditLogs, commentReports, comments, comparisonContestants, comparisons, users,
} from './schema'

const profanity = /\b(?:fuck(?:ing|er)?|shit(?:ty)?|bitch|bastard|slut)\b|(?:चूतिया|मादरचोद|बहनचोद)/iu
const urls = (body: string) => body.match(/(?:https?:\/\/|www\.)\S+/gi)?.length ?? 0
const statusFor = (body: string) => profanity.test(body.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '')) ||
  urls(body) > 0 ? 'PENDING_REVIEW' : 'VISIBLE'

export function publicComments(db: Database, id: string) {
  return db.select({
    id: comments.id, body: comments.body, name: users.name, parentId: comments.parentId,
    contestantId: comments.contestantId, createdAt: comments.createdAt,
  }).from(comments).innerJoin(users, eq(users.id, comments.userId))
    .where(and(eq(comments.comparisonId, id), eq(comments.status, 'VISIBLE'), eq(users.status, 'ACTIVE')))
    .orderBy(asc(comments.createdAt), asc(comments.id)).limit(300)
}

export function createComment(db: Database, comparisonId: string, userId: string, input: NewComment) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'comment-' + userId}))`)
    const account = await tx.query.users.findFirst({ where: eq(users.id, userId) })
    if (!account?.emailVerifiedAt || account.status !== 'ACTIVE') throw new ContentConflict('Your account cannot post comments.')
    if (!await votingInfo(tx, comparisonId)) return null
    if (input.parentId) {
      const parent = await tx.query.comments.findFirst({ where: and(
        eq(comments.id, input.parentId), eq(comments.comparisonId, comparisonId), eq(comments.status, 'VISIBLE'),
      ) })
      if (!parent || parent.parentId) throw new ContentConflict('Reply to a visible top-level comment.')
    }
    if (input.contestantId && !await tx.query.comparisonContestants.findFirst({ where: and(
      eq(comparisonContestants.comparisonId, comparisonId), eq(comparisonContestants.contestantId, input.contestantId),
    ) })) throw new ContentConflict('Choose a contestant in this matchup.')
    const recent = await tx.select({ body: comments.body }).from(comments)
      .where(and(eq(comments.userId, userId), gte(comments.createdAt, new Date(Date.now() - 60_000)))).limit(5)
    if (recent.length >= 5 || recent.some(({ body }) => body === input.body) || urls(input.body) > 2) {
      throw new ContentConflict('Please wait before posting again, and include at most two links.')
    }
    const [created] = await tx.insert(comments).values({
      ...input, comparisonId, userId, status: statusFor(input.body),
    }).returning({ id: comments.id, status: comments.status })
    return created
  })
}

export function reportComment(db: Database, id: string, reporterKey: string, reason: string, userId?: string) {
  return db.transaction(async (tx) => {
    const [comment] = await tx.select({ id: comments.id }).from(comments).innerJoin(comparisons, eq(comparisons.id, comments.comparisonId))
      .where(and(eq(comments.id, id), eq(comments.status, 'VISIBLE'), eq(comparisons.status, 'PUBLISHED')))
      .for('share', { of: comments })
    if (!comment) return false
    await tx.insert(commentReports).values({ commentId: id, reporterKey, reportedBy: userId, reason }).onConflictDoNothing()
    return true
  })
}

export function moderationQueue(db: Database, list: 'pending' | 'reported' | 'recent') {
  const reports = sql<number>`(select count(*)::int from ${commentReports}
    where ${commentReports.commentId} = ${comments.id} and not ${commentReports.resolved})`
  return db.select({
    id: comments.id, body: comments.body, status: comments.status, author: users.name, authorRole: users.role,
    authorStatus: users.status, matchupId: comments.comparisonId, reports, createdAt: comments.createdAt,
  }).from(comments).innerJoin(users, eq(users.id, comments.userId))
    .where(list === 'pending' ? eq(comments.status, 'PENDING_REVIEW') :
      list === 'reported' ? sql`${reports} > 0` : ne(comments.status, 'DELETED'))
    .orderBy(desc(comments.createdAt)).limit(250)
}

export function moderateComment(db: Database, id: string, actorId: string, input: ModerationAction) {
  return db.transaction(async (tx) => {
    const [comment] = await tx.select().from(comments).where(eq(comments.id, id)).for('update')
    if (!comment) return null
    if (input.action === 'suspend_user') {
      const target = await tx.query.users.findFirst({ where: eq(users.id, comment.userId) })
      if (!target || target.role !== 'USER') throw new ContentConflict('Only community voter accounts can be suspended here.')
      await tx.update(users).set({ status: 'SUSPENDED', updatedAt: new Date() }).where(eq(users.id, target.id))
    }
    const status = { approve: 'VISIBLE', hide: 'HIDDEN', delete: 'DELETED', suspend_user: 'HIDDEN' } as const
    const [saved] = await tx.update(comments).set({
      status: status[input.action], moderatedBy: actorId, moderationReason: input.reason || null, updatedAt: new Date(),
    }).where(eq(comments.id, id)).returning({ id: comments.id, status: comments.status })
    await tx.update(commentReports).set({ resolved: true }).where(eq(commentReports.commentId, id))
    await tx.insert(adminAuditLogs).values({
      adminId: actorId, entityId: id, entityType: 'comments', action: input.action.toUpperCase(),
      oldValue: { status: comment.status }, newValue: { status: saved.status, reason: input.reason, userId: comment.userId },
    })
    return saved
  })
}

export async function limitGuestReport(db: Database, reporter: string) {
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(commentReports).where(and(
    eq(commentReports.reporterKey, reporter), gte(commentReports.createdAt, new Date(Date.now() - 60_000)),
  ))
  return count < 10
}
