import { inPublishedPolitics } from './political-catalog'
import { and, asc, eq, isNull, lt, or, sql } from 'drizzle-orm'
import type { Database } from './index'
import { comparisons, notificationEmails, users } from './schema'

export function unsentNotifications(db: Database) {
  const expired = new Date(Date.now() - 120_000)
  return db.select({ id: notificationEmails.id }).from(notificationEmails)
    .where(and(isNull(notificationEmails.sentAt), or(isNull(notificationEmails.leaseAt), lt(notificationEmails.leaseAt, expired))))
    .orderBy(asc(notificationEmails.createdAt)).limit(1000)
}

export function claimNotification(db: Database, id: string) {
  return db.transaction(async (tx) => {
    const now = new Date()
    const [message] = await tx.select().from(notificationEmails).where(and(
      eq(notificationEmails.id, id), isNull(notificationEmails.sentAt),
      or(isNull(notificationEmails.leaseAt), lt(notificationEmails.leaseAt, new Date(now.getTime() - 120_000))),
    )).for('update')
    if (!message) return null
    const [account] = await tx.select({
      email: users.email, emailOptIn: users.emailOptIn, dailyReminderOptIn: users.dailyReminderOptIn,
    }).from(users).where(and(eq(users.id, message.userId), eq(users.status, 'ACTIVE'), sql`${users.emailVerifiedAt} IS NOT NULL`))
    if (!account || (message.kind === 'RESULT' && !account.emailOptIn) ||
      (message.kind === 'DAILY_REMINDER' && !account.dailyReminderOptIn)) {
      await tx.update(notificationEmails).set({ sentAt: now, leaseAt: null }).where(eq(notificationEmails.id, id))
      return null
    }
    await tx.update(notificationEmails).set({ leaseAt: now }).where(eq(notificationEmails.id, id))
    return { ...message, to: account.email }
  })
}

export function finishNotification(db: Database, id: string, delivered: boolean) {
  return db.update(notificationEmails).set({ leaseAt: null, ...(delivered ? { sentAt: new Date() } : {}) })
    .where(eq(notificationEmails.id, id))
}

export async function collectDailyReminders(db: Database, now = new Date()) {
  const timeZone = 'Asia/Kolkata'
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', hourCycle: 'h23',
  }).formatToParts(now).map(({ type, value }) => [type, value]))
  if (Number(parts.hour) < 9) return
  const available = await db.query.comparisons.findFirst({ where: and(
    eq(comparisons.status, 'PUBLISHED'), eq(comparisons.votingStatus, 'OPEN'), inPublishedPolitics(comparisons.categoryId),
    sql`${comparisons.votingStartsAt} <= ${now.toISOString()}::timestamptz AND ${comparisons.votingEndsAt} >= ${now.toISOString()}::timestamptz`,
  ) })
  if (!available) return

  const key = ['reminder', parts.year, parts.month, parts.day].join('/')
  await db.execute(sql`
    INSERT INTO notification_emails (delivery_key, user_id, kind, subject, body, path)
    SELECT ${key + '/'} || id::text, id, 'DAILY_REMINDER', 'Today on Voting Desk',
      'See the open matchups and cast your next community vote.', '/'
    FROM users
    WHERE status = 'ACTIVE' AND email_verified_at IS NOT NULL AND daily_reminder_opt_in
    ON CONFLICT (delivery_key) DO NOTHING
  `)
}
