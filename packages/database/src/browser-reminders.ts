import { inPublishedPolitics } from './political-catalog'
import { and, asc, eq, gt, isNull, lt, lte, or } from 'drizzle-orm'
import type { PushSubscriptionInput } from '@voting/validation'
import type { Transaction } from './content'
import type { Database } from './index'
import { categories, comparisons, pushSubscriptions } from './schema'

type ReminderStore = Database | Transaction
const dayMillis = 86_400_000
// India uses UTC+05:30 year round.
const kolkataTime = (time: Date) => new Date(time.getTime() + 330 * 60_000)
const tomorrow = (local: Date) => new Date(local.getTime() + dayMillis).toISOString().slice(0, 10)

export async function hasPushSubscription(db: ReminderStore, visitorHash: string) {
  return Boolean(await db.query.pushSubscriptions.findFirst({ columns: { id: true },
    where: eq(pushSubscriptions.visitorHash, visitorHash) }))
}

export function savePushSubscription(db: ReminderStore, visitorHash: string, input: PushSubscriptionInput, now = new Date()) {
  const metadata = { visitorHash, ...input.keys, locale: input.locale }
  return db.insert(pushSubscriptions).values({ ...metadata, endpoint: input.endpoint, nextOn: tomorrow(kolkataTime(now)) })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: metadata })
}

export function removePushSubscription(db: ReminderStore, visitorHash: string) {
  return db.delete(pushSubscriptions).where(eq(pushSubscriptions.visitorHash, visitorHash))
}

export async function claimPushReminders(db: ReminderStore, now = new Date()) {
  const local = kolkataTime(now)
  if (local.getUTCHours() < 9) return []
  const [open] = await db.select({ id: comparisons.id }).from(comparisons)
    .innerJoin(categories, eq(categories.id, comparisons.categoryId))
    .where(and(eq(comparisons.status, 'PUBLISHED'), inPublishedPolitics(categories.id),
      eq(comparisons.votingStatus, 'OPEN'), lte(comparisons.votingStartsAt, now), gt(comparisons.votingEndsAt, now)))
    .limit(1)
  if (!open) return []
  const day = local.toISOString().slice(0, 10)
  const next = tomorrow(local)
  return db.transaction(async (tx) => {
    const entries = await tx.select().from(pushSubscriptions).where(and(lte(pushSubscriptions.nextOn, day),
      or(isNull(pushSubscriptions.leaseAt), lt(pushSubscriptions.leaseAt, new Date(now.getTime() - 180_000)))))
      .orderBy(asc(pushSubscriptions.nextOn), asc(pushSubscriptions.id)).limit(24).for('update', { skipLocked: true })
    for (const { id } of entries) await tx.update(pushSubscriptions).set({ leaseAt: now }).where(eq(pushSubscriptions.id, id))
    return entries.map((entry) => ({ ...entry, leaseAt: now, next }))
  })
}

export function finishPushReminder(db: ReminderStore, id: string, leaseAt: Date, next: string, expired: boolean) {
  const leased = and(eq(pushSubscriptions.id, id), eq(pushSubscriptions.leaseAt, leaseAt))
  if (expired) return db.delete(pushSubscriptions).where(leased)
  return db.update(pushSubscriptions).set({ nextOn: next, leaseAt: null }).where(leased)
}
