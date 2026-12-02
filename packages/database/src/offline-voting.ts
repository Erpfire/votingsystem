import { inPublishedPolitics } from './political-catalog'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import { planReleaseSchedule } from '@voting/shared'
import type { BatchInput } from '@voting/validation'
import type { Database } from './index'
import { ContentConflict } from './content'
import { readVoteResults } from './online-voting'
import {
  adminAuditLogs, categories, comparisons, comparisonContestants, contestants, indianStates,
  outboxEvents, stateVoteAggregates, voteAggregates, voteBatches, voteReleaseEvents,
} from './schema'

type Reader = Pick<Database, 'select' | 'query'>
const matchingEvents = (db: Reader, batchId: string) => db.query.voteReleaseEvents.findMany({
  where: eq(voteReleaseEvents.batchId, batchId), orderBy: asc(voteReleaseEvents.sequenceNumber),
})

export async function batchDetails(db: Reader, id: string) {
  const batch = await db.query.voteBatches.findFirst({ where: eq(voteBatches.id, id) })
  if (!batch) return null
  return { batch, events: await matchingEvents(db, id) }
}

export function batchList(db: Reader) {
  return db.query.voteBatches.findMany({ orderBy: desc(voteBatches.createdAt), limit: 300 })
}

export function pendingReleases(db: Reader, batchId?: string) {
  return db.select({ id: voteReleaseEvents.id, scheduledAt: voteReleaseEvents.scheduledAt, uniqueJobKey: voteReleaseEvents.uniqueJobKey })
    .from(voteReleaseEvents).innerJoin(voteBatches, eq(voteBatches.id, voteReleaseEvents.batchId))
    .where(and(eq(voteReleaseEvents.status, 'PENDING'), eq(voteBatches.status, 'ACTIVE'),
      batchId ? eq(voteBatches.id, batchId) : undefined))
    .orderBy(asc(voteReleaseEvents.scheduledAt), asc(voteReleaseEvents.id))
}

export function createVoteBatch(db: Database, input: BatchInput, actorId: string) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'batch-' + input.requestId}))`)
    const existing = await batchDetails(tx, input.requestId)
    if (existing) {
      const batch = existing.batch
      if (batch.createdBy !== actorId || batch.comparisonId !== input.comparisonId || batch.contestantId !== input.contestantId ||
          batch.totalVotes !== input.totalVotes || batch.stateCode !== input.stateCode || batch.scheduleType !== input.scheduleType) {
        throw new ContentConflict('That request already belongs to a different batch.')
      }
      return { ...existing, created: false }
    }

    const [match] = await tx.select().from(comparisons).where(eq(comparisons.id, input.comparisonId)).for('update')
    if (!match || match.status !== 'PUBLISHED' || !['OPEN', 'PAUSED', 'SCHEDULED'].includes(match.votingStatus)) {
      throw new ContentConflict('Choose a published matchup that can still accept collected votes.')
    }
    const [category] = await tx.select({ status: categories.status }).from(categories)
      .where(and(eq(categories.id, match.categoryId), inPublishedPolitics(categories.id))).for('share')
    if (category?.status !== 'PUBLISHED' || input.startAt < match.votingStartsAt || input.endAt > match.votingEndsAt ||
        input.endAt <= new Date()) {
      throw new ContentConflict('The release window must finish in the future and fit inside the matchup’s voting window.')
    }
    const [entrant] = await tx.select({ id: contestants.id }).from(comparisonContestants)
      .innerJoin(contestants, eq(contestants.id, comparisonContestants.contestantId))
      .where(and(eq(comparisonContestants.comparisonId, match.id), eq(contestants.id, input.contestantId),
        eq(contestants.status, 'PUBLISHED'))).for('share', { of: contestants })
    if (!entrant) throw new ContentConflict('Choose a published contestant in this matchup.')
    const state = await tx.query.indianStates.findFirst({ where: eq(indianStates.code, input.stateCode) })
    if (!state || (state.code !== 'UNSPEC' && !state.isSelectableByVoter)) throw new ContentConflict('Choose a valid state or union territory.')

    const schedule = planReleaseSchedule(input)
    const [batch] = await tx.insert(voteBatches).values({
      id: input.requestId, comparisonId: input.comparisonId, contestantId: input.contestantId,
      stateCode: input.stateCode, totalVotes: input.totalVotes, scheduleType: input.scheduleType,
      scheduleConfig: { steps: schedule.length }, startAt: input.startAt, endAt: input.endAt,
      status: 'ACTIVE', notes: input.notes || null, createdBy: actorId,
    }).returning()
    const events = await tx.insert(voteReleaseEvents).values(schedule.map((event, index) => ({
      ...event, batchId: batch.id, sequenceNumber: index + 1, uniqueJobKey: batch.id + '-' + (index + 1),
    }))).returning()
    await tx.insert(adminAuditLogs).values({
      adminId: actorId, action: 'CREATE', entityType: 'vote_batches', entityId: batch.id,
      newValue: { totalVotes: batch.totalVotes, stateCode: batch.stateCode, scheduleType: batch.scheduleType, releases: events.length },
    })
    return { batch, events, created: true }
  })
}

export function publishOfflineRelease(db: Database, eventId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const [identified] = await tx.select({ comparisonId: voteBatches.comparisonId, batchId: voteBatches.id })
      .from(voteReleaseEvents).innerJoin(voteBatches, eq(voteBatches.id, voteReleaseEvents.batchId))
      .where(eq(voteReleaseEvents.id, eventId))
    if (!identified) return { status: 'skipped' as const }

    await tx.select({ id: comparisons.id }).from(comparisons).where(eq(comparisons.id, identified.comparisonId)).for('update')
    const [batch] = await tx.select().from(voteBatches).where(eq(voteBatches.id, identified.batchId)).for('update')
    const [event] = await tx.select().from(voteReleaseEvents).where(eq(voteReleaseEvents.id, eventId)).for('update')
    if (!batch || !event || batch.status !== 'ACTIVE' || event.status !== 'PENDING') return { status: 'skipped' as const }
    if (event.scheduledAt > now) return { status: 'early' as const, scheduledAt: event.scheduledAt }
    const delta = Math.min(event.voteIncrement, batch.totalVotes - batch.publishedVotes)
    const publishedVotes = batch.publishedVotes + delta
    const status = publishedVotes === batch.totalVotes ? 'COMPLETED' : 'ACTIVE'
    await tx.update(voteBatches).set({ status, publishedVotes, updatedAt: now }).where(eq(voteBatches.id, batch.id))
    await tx.update(voteReleaseEvents).set({ status: 'PROCESSED', processedAt: now, errorMessage: null })
      .where(eq(voteReleaseEvents.id, event.id))
    if (!delta) return { status: 'published' as const, delta }

    const amount = BigInt(delta)
    await tx.insert(voteAggregates).values({
      comparisonId: batch.comparisonId, contestantId: batch.contestantId,
      publishedOfflineVotes: amount, totalVotes: amount, updatedAt: now,
    }).onConflictDoUpdate({
      target: [voteAggregates.comparisonId, voteAggregates.contestantId],
      set: { publishedOfflineVotes: sql`${voteAggregates.publishedOfflineVotes} + ${amount}`,
        totalVotes: sql`${voteAggregates.totalVotes} + ${amount}`, updatedAt: now },
    })
    await tx.insert(stateVoteAggregates).values({
      comparisonId: batch.comparisonId, contestantId: batch.contestantId, stateCode: batch.stateCode, totalVotes: amount,
    }).onConflictDoUpdate({
      target: [stateVoteAggregates.comparisonId, stateVoteAggregates.contestantId, stateVoteAggregates.stateCode],
      set: { totalVotes: sql`${stateVoteAggregates.totalVotes} + ${amount}` },
    })
    const results = await readVoteResults(tx, batch.comparisonId)
    await tx.insert(outboxEvents).values({ comparisonId: batch.comparisonId, eventType: 'VOTE_TOTAL_UPDATED', payload: results })
    return { status: 'published' as const, delta }
  })
}

export function releaseQueueFailure(db: Database, keys: string[]) {
  if (!keys.length) return
  return db.update(voteReleaseEvents).set({ errorMessage: 'Queue enqueue failed. Awaiting recovery.' })
    .where(and(inArray(voteReleaseEvents.uniqueJobKey, keys), eq(voteReleaseEvents.status, 'PENDING')))
}

export function controlVoteBatch(db: Database, input: {
  id: string; actorId: string; action: import('@voting/validation').BatchAction; endAt?: Date;
}, now = new Date()) {
  return db.transaction(async (tx) => {
    const { id, actorId, action, endAt } = input
    const known = await tx.query.voteBatches.findFirst({ columns: { comparisonId: true }, where: eq(voteBatches.id, id) })
    if (!known) return null
    const [match] = await tx.select().from(comparisons).where(eq(comparisons.id, known.comparisonId)).for('update')
    const [batch] = await tx.select().from(voteBatches).where(eq(voteBatches.id, id)).for('update')
    if (!batch || !match) return null

    const next = { pause: 'PAUSED', resume: 'ACTIVE', cancel: 'CANCELLED', accelerate: batch.status } as const
    const intended = next[action]
    if (action !== 'accelerate' && intended === batch.status) return batch
    if (batch.status === 'COMPLETED' || batch.status === 'CANCELLED') throw new ContentConflict('This batch has already finished.')
    if (action === 'pause' && batch.status !== 'ACTIVE' || action === 'resume' && batch.status !== 'PAUSED') {
      throw new ContentConflict('This action does not apply to the current batch status.')
    }

    if (action === 'cancel') {
      await tx.update(voteReleaseEvents).set({ status: 'CANCELLED', errorMessage: null }).where(and(
        eq(voteReleaseEvents.batchId, id), eq(voteReleaseEvents.status, 'PENDING'),
      ))
    }

    if (action === 'accelerate') {
      const duration = (endAt?.getTime() ?? 0) - now.getTime()
      if (!endAt || duration <= 0 || endAt >= batch.endAt || endAt > match.votingEndsAt) {
        throw new ContentConflict('Choose an earlier release end time that is still in the future.')
      }
      const pending = (await matchingEvents(tx, id)).filter(({ status }) => status === 'PENDING')
      for (const [index, event] of pending.entries()) {
        const compressed = now.getTime() + Math.floor(duration * (index + 1) / pending.length)
        await tx.update(voteReleaseEvents).set({
          scheduledAt: new Date(Math.min(event.scheduledAt.getTime(), compressed)), errorMessage: null,
        }).where(eq(voteReleaseEvents.id, event.id))
      }
    }

    const [updated] = await tx.update(voteBatches).set({
      status: intended, updatedAt: now, ...(action === 'accelerate' && { endAt }),
    }).where(eq(voteBatches.id, id)).returning()
    await tx.insert(adminAuditLogs).values({
      adminId: actorId, action: action.toUpperCase(), entityType: 'vote_batches', entityId: id,
      oldValue: { status: batch.status, endsAt: batch.endAt.toISOString(), publishedVotes: batch.publishedVotes },
      newValue: { status: updated.status, endsAt: updated.endAt.toISOString(), publishedVotes: updated.publishedVotes },
    })
    return updated
  })
}
