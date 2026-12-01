import { randomBytes, randomInt } from 'node:crypto'
import { and, asc, desc, eq, isNull, or, sql } from 'drizzle-orm'
import type { Database } from './index'
import { ContentConflict } from './content'
import { readVoteResults } from './online-voting'
import {
  adminAuditLogs, categoryTranslations, comparisons, comparisonContestants, comparisonTranslations, contestants,
  languages, matchupPrizeWinners, notificationEmails, outboxEvents, users, voteAggregates, voteBatches, votes,
} from './schema'

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0]
const inr = (rank: number) => rank === 1 ? 100 : rank === 2 ? 50 : rank === 3 ? 10 : 1
const claimCode = () => 'WIN-' + randomBytes(8).toString('hex').toUpperCase().match(/.{4}/g)!.join('-')
const labelPath = (code: string, category: string, comparison: string) =>
  '/' + [code, category, comparison].map(encodeURIComponent).join('/')

export function upcomingPollClosures(db: Database) {
  return db.select({ id: comparisons.id, votingEndsAt: comparisons.votingEndsAt })
    .from(comparisons).where(and(eq(comparisons.status, 'PUBLISHED'), isNull(comparisons.closedProcessedAt)))
    .orderBy(asc(comparisons.votingEndsAt)).limit(1000)
}

async function closingLabels(tx: Tx, match: typeof comparisons.$inferSelect) {
  const locale = await tx.query.languages.findFirst({ where: eq(languages.isDefault, true) })
  if (!locale) return { title: 'your Voting Desk matchup', path: '/' }
  const translated = await tx.query.comparisonTranslations.findFirst({
    where: and(eq(comparisonTranslations.comparisonId, match.id), eq(comparisonTranslations.languageId, locale.id)),
  })
  const category = await tx.query.categoryTranslations.findFirst({
    where: and(eq(categoryTranslations.categoryId, match.categoryId), eq(categoryTranslations.languageId, locale.id)),
  })
  return {
    title: translated?.title ?? 'your Voting Desk matchup',
    path: translated && category ? labelPath(locale.code, category.slug, translated.slug) : '/',
  }
}

export function closeMatchup(db: Database, id: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const [match] = await tx.select().from(comparisons).where(eq(comparisons.id, id)).for('update')
    if (!match || match.status !== 'PUBLISHED' || match.closedProcessedAt) return { status: 'skipped' as const }
    if (match.votingEndsAt > now) return { status: 'wait' as const, until: match.votingEndsAt }

    // Wait for known releases before drawing. Closing the public poll still happens at its deadline.
    const activeBatch = await tx.query.voteBatches.findFirst({
      where: and(eq(voteBatches.comparisonId, id),
        or(eq(voteBatches.status, 'ACTIVE'), eq(voteBatches.status, 'PAUSED'))),
    })
    if (activeBatch) {
      if (match.votingStatus !== 'CLOSED') {
        await tx.update(comparisons).set({ votingStatus: 'CLOSED', updatedAt: now }).where(eq(comparisons.id, id))
        await tx.insert(outboxEvents).values({ comparisonId: id, eventType: 'VOTE_TOTAL_UPDATED', payload: await readVoteResults(tx, id) })
      }
      return { status: 'wait' as const, until: new Date(now.getTime() + 30_000) }
    }

    const [winning] = await tx.select({
      contestantId: voteAggregates.contestantId, total: voteAggregates.totalVotes,
    }).from(voteAggregates).innerJoin(comparisonContestants, and(
      eq(comparisonContestants.comparisonId, voteAggregates.comparisonId),
      eq(comparisonContestants.contestantId, voteAggregates.contestantId),
    )).innerJoin(contestants, eq(contestants.id, voteAggregates.contestantId))
      .where(and(eq(voteAggregates.comparisonId, id), eq(contestants.status, 'PUBLISHED')))
      .orderBy(desc(voteAggregates.totalVotes), asc(comparisonContestants.displayOrder), asc(voteAggregates.contestantId))
      .limit(1)
    const winnerContestantId = winning && winning.total > 0n ? winning.contestantId : null
    const labels = await closingLabels(tx, match)
    const participants = await tx.selectDistinct({
      id: users.id, emailOptIn: users.emailOptIn, contestantId: votes.contestantId,
    }).from(votes).innerJoin(users, eq(users.id, votes.userId))
      .where(and(eq(votes.comparisonId, id), eq(users.status, 'ACTIVE'), sql`${users.emailVerifiedAt} IS NOT NULL`))
    const eligible = match.prizePoolEnabled && winnerContestantId
      ? [...new Set(participants.filter(({ contestantId }) => contestantId === winnerContestantId).map(({ id }) => id))].sort()
      : []
    for (let i = eligible.length - 1; i > 0; i--) {
      const swap = randomInt(i + 1)
      ;[eligible[i], eligible[swap]] = [eligible[swap], eligible[i]]
    }

    const prizes = eligible.slice(0, 103).map((userId, index) => ({
      comparisonId: id, userId, rank: index + 1, prizeAmountInr: inr(index + 1), claimCode: claimCode(),
    }))
    if (prizes.length) await tx.insert(matchupPrizeWinners).values(prizes)
    const resultUsers = [...new Set(participants.filter(({ emailOptIn }) => emailOptIn).map(({ id }) => id))]
    const mail: (typeof notificationEmails.$inferInsert)[] = [
      ...resultUsers.map((userId) => ({
        deliveryKey: 'result/' + id + '/' + userId, comparisonId: id, userId, kind: 'RESULT' as const,
        subject: 'Voting Desk results are ready', body: 'Voting has closed for ' + labels.title + '. See the final community totals.',
        path: labels.path,
      })),
      ...prizes.map((prize) => ({
        deliveryKey: 'prize/' + id + '/' + prize.userId, comparisonId: id, userId: prize.userId, kind: 'PRIZE' as const,
        subject: 'Your Voting Desk prize claim',
        body: 'Your entry for ' + labels.title + ' was selected for a ₹' + prize.prizeAmountInr + ' prize. Claim code: ' +
          prize.claimCode + '. Contact the site administrator to arrange the payout.',
        path: '/account',
      })),
    ]
    for (let i = 0; i < mail.length; i += 500) await tx.insert(notificationEmails).values(mail.slice(i, i + 500)).onConflictDoNothing()
    await tx.update(comparisons).set({ votingStatus: 'CLOSED', winnerContestantId, closedProcessedAt: now, updatedAt: now })
      .where(eq(comparisons.id, id))
    if (match.createdBy) {
      await tx.insert(adminAuditLogs).values({
        adminId: match.createdBy, entityId: id, entityType: 'comparisons', action: 'AUTO_CLOSE',
        newValue: { winnerContestantId, eligibleEntries: eligible.length, awardedRanks: prizes.length },
      })
    }
    await tx.insert(outboxEvents).values({ comparisonId: id, eventType: 'VOTE_TOTAL_UPDATED', payload: await readVoteResults(tx, id) })
    return { status: 'closed' as const, winnerContestantId, prizes: prizes.length }
  })
}

export function prizePayouts(db: Database, comparisonId?: string) {
  return db.select({
    id: matchupPrizeWinners.id, comparisonId: matchupPrizeWinners.comparisonId, rank: matchupPrizeWinners.rank,
    name: users.name, email: users.email, claimCode: matchupPrizeWinners.claimCode,
    prizeAmountInr: matchupPrizeWinners.prizeAmountInr, payoutStatus: matchupPrizeWinners.payoutStatus,
    adminNotes: matchupPrizeWinners.adminNotes, paidAt: matchupPrizeWinners.paidAt,
  }).from(matchupPrizeWinners).innerJoin(users, eq(users.id, matchupPrizeWinners.userId))
    .where(comparisonId ? eq(matchupPrizeWinners.comparisonId, comparisonId) : undefined)
    .orderBy(desc(matchupPrizeWinners.createdAt), asc(matchupPrizeWinners.rank)).limit(500)
}

export function setPrizePayout(db: Database, id: string, actorId: string, payoutStatus: 'CONTACTED' | 'PAID' | 'FORFEITED', adminNotes: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(matchupPrizeWinners).where(eq(matchupPrizeWinners.id, id)).for('update')
    if (!row) return null
    if (row.payoutStatus === 'PAID' && payoutStatus !== 'PAID') throw new ContentConflict('A paid prize keeps its payout record.')
    const paidAt = payoutStatus === 'PAID' ? (row.paidAt ?? new Date()) : null
    const [saved] = await tx.update(matchupPrizeWinners).set({ paidAt, payoutStatus, adminNotes })
      .where(eq(matchupPrizeWinners.id, id)).returning()
    await tx.insert(adminAuditLogs).values({
      adminId: actorId, entityId: id, entityType: 'matchup_prize_winners', action: 'UPDATE_PAYOUT',
      oldValue: { payoutStatus: row.payoutStatus }, newValue: { payoutStatus },
    })
    return saved
  })
}
