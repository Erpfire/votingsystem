import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { afterAll, expect, test } from 'vitest'
import { castVote, createDatabase, createVoteBatch, findAccountByEmail, publishOfflineRelease, readVoteResults, votes } from '../src'
import { createTestPoll, deleteTestPoll } from './fixtures'

const { db, pool } = createDatabase()
afterAll(() => pool.end())

test.each([0, 30])('200 collected votes merge exactly once with 100 existing and %i concurrent votes', async (concurrentVotes) => {
  const poll = await createTestPoll()
  const online = () => castVote(db, { comparisonId: poll.id, contestantId: poll.contestantIds[0],
    stateCode: 'MH', visitorHash: randomUUID(), idempotencyKey: randomUUID() })
  try {
    await Promise.all(Array.from({ length: 100 }, online))
    const admin = await findAccountByEmail(db, process.env.BOOTSTRAP_ADMIN_EMAIL!.trim().toLowerCase())
    const input = { requestId: randomUUID(), comparisonId: poll.id, contestantId: poll.contestantIds[0],
      stateCode: 'DL', totalVotes: 200, startAt: new Date(), endAt: new Date(Date.now() + 15_000),
      scheduleType: 'RANDOMIZED' as const, notes: 'Test-only collected votes', steps: 4 }
    const first = await createVoteBatch(db, input, admin!.id)
    const retry = await createVoteBatch(db, input, admin!.id)
    expect(retry.created).toBe(false)
    expect(retry.events).toEqual(first.events)
    expect((await readVoteResults(db, poll.id)).totalVotes).toBe('100')
    expect(await publishOfflineRelease(db, first.events[0].id, new Date(input.startAt.getTime() - 1)))
      .toMatchObject({ status: 'early' })
    const after = new Date(input.endAt.getTime() + 1)
    const release = (event: typeof first.events[number]) => publishOfflineRelease(db, event.id, after)
    await Promise.all([...first.events.map(release), ...first.events.map(release), ...Array.from({ length: concurrentVotes }, online)])
    const totals = await readVoteResults(db, poll.id)
    expect(totals).toMatchObject({ totalVotes: String(300 + concurrentVotes), states: expect.arrayContaining([
      expect.objectContaining({ stateCode: 'MH', totalVotes: String(100 + concurrentVotes) }),
      expect.objectContaining({ stateCode: 'DL', totalVotes: '200' }),
    ]) })
    expect(await db.query.votes.findMany({ where: eq(votes.comparisonId, poll.id) })).toHaveLength(100 + concurrentVotes)
  } finally {
    await deleteTestPoll(poll.id)
  }
}, 12_000)

test('pause, accelerate, resume, and cancellation preserve releases already published', async () => {
  const { controlVoteBatch, batchDetails } = await import('../src')
  const poll = await createTestPoll()
  try {
    const admin = (await findAccountByEmail(db, process.env.BOOTSTRAP_ADMIN_EMAIL!.trim().toLowerCase()))!
    const id = randomUUID()
    const started = Date.now()
    const initial = await createVoteBatch(db, {
      requestId: id, comparisonId: poll.id, contestantId: poll.contestantIds[0], stateCode: 'MH',
      totalVotes: 500, startAt: new Date(started), endAt: new Date(started + 40_000),
      scheduleType: 'CUSTOM', notes: 'Test-only batch',
      milestones: [
        { scheduledAt: new Date(started + 5_000), voteIncrement: 200 },
        { scheduledAt: new Date(started + 30_000), voteIncrement: 300 },
      ],
    }, admin.id)
    await publishOfflineRelease(db, initial.events[0].id, new Date(started + 6_000))
    await controlVoteBatch(db, { id, actorId: admin.id, action: 'pause' })
    expect(await publishOfflineRelease(db, initial.events[1].id, new Date(started + 31_000)))
      .toEqual({ status: 'skipped' })
    await controlVoteBatch(db, { id, actorId: admin.id, action: 'accelerate', endAt: new Date(started + 18_000) })
    const adjusted = await batchDetails(db, id)
    expect(adjusted?.events[1]).toMatchObject({ id: initial.events[1].id, voteIncrement: 300, scheduledAt: new Date(started + 18_000) })
    await controlVoteBatch(db, { id, actorId: admin.id, action: 'resume' })
    await controlVoteBatch(db, { id, actorId: admin.id, action: 'cancel' })
    const after = await batchDetails(db, id)
    expect(after?.batch).toMatchObject({ status: 'CANCELLED', publishedVotes: 200 })
    expect(after?.events.map((event) => event.status)).toEqual(['PROCESSED', 'CANCELLED'])
    expect((await readVoteResults(db, poll.id)).totalVotes).toBe('200')
  } finally {
    await deleteTestPoll(poll.id)
  }
})

test('reconciliation raises an alert without rewriting or duplicating counts', async () => {
  const { reconcileVotes, reconciliationAlerts, voteAggregates } = await import('../src')
  const poll = await createTestPoll()
  try {
    const contestantId = poll.contestantIds[0]
    const { and } = await import('drizzle-orm')
    const scoped = and(eq(voteAggregates.comparisonId, poll.id), eq(voteAggregates.contestantId, contestantId))
    await db.update(voteAggregates).set({ onlineVotes: 4n, totalVotes: 4n }).where(scoped)
    await Promise.all([reconcileVotes(db), reconcileVotes(db)])
    const lookup = () => db.query.reconciliationAlerts.findMany({ where: eq(reconciliationAlerts.comparisonId, poll.id) })
    expect(await lookup()).toMatchObject([{ resolved: false, expectedOnline: 0n, actualOnline: 4n }])
    expect((await readVoteResults(db, poll.id)).totalVotes).toBe('4')
    await db.update(voteAggregates).set({ onlineVotes: 0n, totalVotes: 0n }).where(scoped)
    await reconcileVotes(db)
    expect(await lookup()).toMatchObject([{ resolved: true }])
  } finally {
    await deleteTestPoll(poll.id)
  }
})
