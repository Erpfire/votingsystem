import { randomUUID } from 'node:crypto'
import { eq, sql } from 'drizzle-orm'
import { afterAll, expect, test } from 'vitest'
import {
  claimPushReminders, comparisons, createDatabase, finishPushReminder, hasPushSubscription,
  removePushSubscription, savePushSubscription,
} from '../src'
import { createTestPoll, deleteTestPoll } from './fixtures'

const { db, pool } = createDatabase()
afterAll(() => pool.end())

test('browser reminders start the next day, lease once, retry and remove expired endpoints', async () => {
  const poll = await createTestPoll()
  const base = new Date(Date.now() - 86_400_000)
  base.setUTCHours(4, 0, 0, 0)
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`create temporary table push_subscriptions (like public.push_subscriptions including all) on commit drop`)
      await tx.update(comparisons).set({
        votingStartsAt: new Date(base.getTime() - 600_000),
        votingEndsAt: new Date(base.getTime() + 3 * 86_400_000),
      }).where(eq(comparisons.id, poll.id))
      const visitor = randomUUID()
      const enrollment = {
        endpoint: 'https://fcm.googleapis.com/fcm/send/' + randomUUID(),
        keys: { p256dh: 'A'.repeat(87), auth: 'A'.repeat(22) }, locale: 'en',
      }
      await savePushSubscription(tx, visitor, enrollment, base)
      await savePushSubscription(tx, visitor, enrollment, base)
      expect(await hasPushSubscription(tx, visitor)).toBe(true)
      expect(await claimPushReminders(tx, base)).toEqual([])
      const nextDay = new Date(base.getTime() + 86_400_000)
      expect(await claimPushReminders(tx, new Date(nextDay.getTime() - 2 * 3_600_000))).toEqual([])
      const [claim] = await claimPushReminders(tx, nextDay)
      expect(claim).toMatchObject({ visitorHash: visitor, leaseAt: nextDay })
      expect(await claimPushReminders(tx, nextDay)).toEqual([])
      const retry = new Date(nextDay.getTime() + 240_000)
      const [leasedAgain] = await claimPushReminders(tx, retry)
      expect(leasedAgain).toMatchObject({ id: claim.id, leaseAt: retry })
      await finishPushReminder(tx, claim.id, claim.leaseAt, claim.next, true)
      expect(await hasPushSubscription(tx, visitor)).toBe(true)
      await finishPushReminder(tx, leasedAgain.id, retry, leasedAgain.next, false)
      expect(await claimPushReminders(tx, retry)).toEqual([])
      const [later] = await claimPushReminders(tx, new Date(retry.getTime() + 86_400_000))
      await finishPushReminder(tx, later.id, later.leaseAt, later.next, true)
      expect(await hasPushSubscription(tx, visitor)).toBe(false)
      await savePushSubscription(tx, visitor, enrollment, base)
      await removePushSubscription(tx, visitor)
      expect(await hasPushSubscription(tx, visitor)).toBe(false)
    })
  } finally {
    await deleteTestPoll(poll.id)
  }
})
