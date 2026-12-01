import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'
import { castVote, comparisons, createDatabase, outboxEvents, readVoteResults, voteAggregates, votes } from '../src'
import { createTestPoll, deleteTestPoll } from './fixtures'

const { db, pool } = createDatabase()
afterAll(() => pool.end())
const fixture = (poll: Awaited<ReturnType<typeof createTestPoll>>, stateCode = 'MH') => ({
  comparisonId: poll.id, contestantId: poll.contestantIds[0], stateCode,
  visitorHash: randomUUID(), idempotencyKey: randomUUID(),
})

describe('authoritative online voting', () => {
  it('adds one statewide vote and one outbox event, and replays an identical request', async () => {
    const poll = await createTestPoll()
    try {
      await Promise.all(Array.from({ length: 100 }, () => castVote(db, fixture(poll))))
      const input = fixture(poll)
      const [a, b] = await Promise.all([castVote(db, input), castVote(db, input)])
      expect([a.created, b.created].sort()).toEqual([false, true])
      expect(b.results).toMatchObject({ totalVotes: '101', states: [{ stateCode: 'MH', totalVotes: '101' }] })
      await expect(castVote(db, { ...input, stateCode: 'DL' })).rejects.toMatchObject({ code: 'REQUEST_CONFLICT' })
      await expect(castVote(db, { ...input, idempotencyKey: randomUUID() })).rejects.toMatchObject({ code: 'ALREADY_VOTED' })
      const events = await db.query.outboxEvents.findMany({ where: eq(outboxEvents.comparisonId, poll.id) })
      expect(events).toHaveLength(101)
      expect(events).toContainEqual(expect.objectContaining({ eventType: 'VOTE_TOTAL_UPDATED', payload: expect.objectContaining({
        comparisonId: poll.id, totalVotes: '101', states: b.results.states,
      }) }))
    } finally {
      await deleteTestPoll(poll.id)
    }
  })

  it('commits 50 concurrent votes with exact ledger, aggregate, and state totals', async () => {
    const poll = await createTestPoll()
    try {
      const responses = await Promise.all(Array.from({ length: 50 }, (_, index) =>
        castVote(db, { ...fixture(poll, index < 30 ? 'MH' : 'DL'), contestantId: poll.contestantIds[index % 2] }),
      ))
      expect(responses.every(({ created }) => created)).toBe(true)
      const recorded = await db.query.votes.findMany({ where: eq(votes.comparisonId, poll.id) })
      const stored = await db.query.voteAggregates.findMany({ where: eq(voteAggregates.comparisonId, poll.id) })
      expect(recorded).toHaveLength(50)
      expect(stored.map((row) => [row.onlineVotes, row.publishedOfflineVotes, row.totalVotes])).toEqual([
        [25n, 0n, 25n], [25n, 0n, 25n],
      ])
      const results = await readVoteResults(db, poll.id)
      expect(results.totalVotes).toBe('50')
      expect(results.states.filter(({ stateCode }) => stateCode === 'MH').map(({ totalVotes }) => totalVotes)).toEqual(['15', '15'])
    } finally {
      await deleteTestPoll(poll.id)
    }
  })

  it('requires valid states, checks CAPTCHA, enforces limits, and respects poll closure', async () => {
    const poll = await createTestPoll('CAPTCHA_GUEST')
    try {
      await expect(castVote(db, fixture(poll))).rejects.toMatchObject({ code: 'CAPTCHA_REQUIRED' })
      await expect(castVote(db, { ...fixture(poll, 'UNSPEC'), captchaPassed: true })).rejects.toMatchObject({ code: 'INVALID_STATE' })
      await expect(castVote(db, { ...fixture(poll), contestantId: randomUUID(), captchaPassed: true }))
        .rejects.toMatchObject({ code: 'INVALID_CONTESTANT' })
      await db.update(comparisons).set({ votingPolicy: 'RATE_LIMITED', votingPolicyConfig: { maxVotes: 2, windowSeconds: 60 } })
        .where(eq(comparisons.id, poll.id))
      const input = fixture(poll)
      await castVote(db, input)
      await castVote(db, { ...input, idempotencyKey: randomUUID() })
      await expect(castVote(db, { ...input, idempotencyKey: randomUUID() })).rejects.toMatchObject({ code: 'RATE_LIMITED' })
      await db.update(comparisons).set({ votingStatus: 'CLOSED' }).where(eq(comparisons.id, poll.id))
      await expect(castVote(db, fixture(poll))).rejects.toMatchObject({ code: 'POLL_CLOSED' })
      expect((await readVoteResults(db, poll.id)).totalVotes).toBe('2')
    } finally {
      await deleteTestPoll(poll.id)
    }
  })
})
