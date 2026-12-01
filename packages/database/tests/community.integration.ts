import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { afterAll, expect, test } from 'vitest'
import {
  castVote, closeMatchup, createComment, createDatabase, defaultLocale, findAccountByEmail, moderateComment,
  moderationQueue, notificationEmails, prizePayouts, publicComments, reportComment, setPrizePayout, voterDashboard,
} from '../src'
import { createTestAdmin, createTestPoll, deleteTestAccount, deleteTestPoll, suspendTestAccount } from './fixtures'

const { db, pool } = createDatabase()
afterAll(() => pool.end())
const admin = async () => (await findAccountByEmail(db, process.env.BOOTSTRAP_ADMIN_EMAIL!.trim().toLowerCase()))!

test('the audited draw selects a verified active winner-side voter, queues mail, and preserves paid status', async () => {
  const poll = await createTestPoll()
  const emails = Array.from({ length: 3 }, () => 'phase8-' + randomUUID() + '@example.test')
  try {
    for (const email of emails) await createTestAdmin(email, 'A local test password', 'USER')
    const voters = await Promise.all(emails.map((email) => findAccountByEmail(db, email)))
    const { comparisons } = await import('../src')
    await db.update(comparisons).set({ prizePoolEnabled: true }).where(eq(comparisons.id, poll.id))
    for (const [index, voter] of voters.entries()) {
      await castVote(db, { userId: voter!.id, comparisonId: poll.id, contestantId: poll.contestantIds[index === 2 ? 1 : 0],
        stateCode: 'MH', idempotencyKey: randomUUID() })
    }
    await suspendTestAccount(emails[1])
    const closeTime = new Date(Date.now() + 7_200_000)
    expect(await closeMatchup(db, poll.id, closeTime)).toEqual({
      status: 'closed', winnerContestantId: poll.contestantIds[0], prizes: 1,
    })
    expect(await closeMatchup(db, poll.id, closeTime)).toEqual({ status: 'skipped' })
    const payouts = await prizePayouts(db, poll.id)
    expect(payouts).toMatchObject([{ email: emails[0], payoutStatus: 'UNCLAIMED', rank: 1, prizeAmountInr: 100 }])
    expect(payouts[0].claimCode).toMatch(/^WIN-(?:[0-9A-F]{4}-){3}[0-9A-F]{4}$/)
    const mail = await db.query.notificationEmails.findMany({ where: eq(notificationEmails.comparisonId, poll.id) })
    expect(mail.map(({ kind }) => kind).sort()).toEqual(['PRIZE', 'RESULT', 'RESULT'])
    expect(mail.some(({ userId }) => userId === voters[1]!.id)).toBe(false)
    const locale = await defaultLocale(db)
    const profile = await voterDashboard(db, voters[0]!.id, locale.id, locale.code)
    expect(profile.prediction).toEqual({ decided: 1, correct: 1 })
    expect(profile.prizes[0]).toMatchObject({ claimCode: payouts[0].claimCode, amount: 100 })
    expect(await setPrizePayout(db, payouts[0].id, (await admin()).id, 'PAID', 'Test-only payout recorded'))
      .toMatchObject({ payoutStatus: 'PAID', paidAt: expect.any(Date) })
  } finally {
    await deleteTestPoll(poll.id)
    for (const email of emails) await deleteTestAccount(email)
  }
})

test('moderation keeps flagged text private until approval, then handles reports and suspension', async () => {
  const poll = await createTestPoll()
  const email = 'mod-' + randomUUID() + '@example.test'
  try {
    await createTestAdmin(email, 'A local test password', 'USER')
    const voter = (await findAccountByEmail(db, email))!
    const actor = await admin()
    const pending = await createComment(db, poll.id, voter.id, { body: 'A link that needs review: https://example.test/' })
    expect(pending).toMatchObject({ status: 'PENDING_REVIEW' })
    expect(await publicComments(db, poll.id)).toEqual([])
    expect(await moderationQueue(db, 'pending')).toEqual(expect.arrayContaining([expect.objectContaining({ id: pending!.id })]))
    await moderateComment(db, pending!.id, actor.id, { action: 'approve', reason: 'Reviewed link' })
    const reply = await createComment(db, poll.id, voter.id, { body: 'Here is a follow-up reply.', parentId: pending!.id })
    expect(reply?.status).toBe('VISIBLE')
    await reportComment(db, pending!.id, 'test-reporter', 'Reported for review')
    await reportComment(db, pending!.id, 'test-reporter', 'Duplicate report')
    expect(await moderationQueue(db, 'reported')).toEqual(expect.arrayContaining([expect.objectContaining({ id: pending!.id, reports: 1 })]))
    await moderateComment(db, pending!.id, actor.id, { action: 'suspend_user', reason: 'Test-only suspension' })
    expect(await publicComments(db, poll.id)).toEqual([])
    expect((await findAccountByEmail(db, email))?.status).toBe('SUSPENDED')
  } finally {
    await deleteTestPoll(poll.id)
    await deleteTestAccount(email)
  }
})
