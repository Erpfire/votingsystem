import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { afterAll, expect, test } from 'vitest'
import { castVote, createDatabase, createVoteBatch, findAccountByEmail, publishOfflineRelease, readVoteResults, votes } from '../src'
import { createTestPoll, deleteTestPoll } from './fixtures'

const { db, pool } = createDatabase()
afterAll(() => pool.end())

test('200 offline votes stay private until release, merge with online votes, and count only once', async () => {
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
    await Promise.all([...first.events.map(release), ...first.events.map(release), ...Array.from({ length: 30 }, online)])
    const totals = await readVoteResults(db, poll.id)
    expect(totals).toMatchObject({ totalVotes: '330', states: expect.arrayContaining([
      expect.objectContaining({ stateCode: 'MH', totalVotes: '130' }),
      expect.objectContaining({ stateCode: 'DL', totalVotes: '200' }),
    ]) })
    expect(await db.query.votes.findMany({ where: eq(votes.comparisonId, poll.id) })).toHaveLength(130)
  } finally {
    await deleteTestPoll(poll.id)
  }
}, 12_000)
