import { and, desc, eq, or, sql } from 'drizzle-orm'
import type { Database } from './index'
import { voteProfile } from './online-voting'
import {
  categoryTranslations, comparisons, comparisonTranslations, contestantTranslations, matchupPrizeWinners, votes,
} from './schema'

export async function voterActivity(db: Database, actor: { userId?: string; visitorHash?: string }, languageId: string, code: string) {
  if (!actor.userId && !actor.visitorHash) return { prediction: { correct: 0, decided: 0 }, history: [] }
  const identity = or(
    actor.userId ? eq(votes.userId, actor.userId) : undefined,
    actor.visitorHash ? eq(votes.voterTokenHash, actor.visitorHash) : undefined,
  )
  const [history, score] = await Promise.all([
    db.select({
      id: votes.id, contestantName: contestantTranslations.name, state: votes.stateCode, pickedId: votes.contestantId,
      title: comparisonTranslations.title, slug: comparisonTranslations.slug, category: categoryTranslations.slug,
      winnerId: comparisons.winnerContestantId, createdAt: votes.createdAt,
    }).from(votes).innerJoin(comparisons, eq(comparisons.id, votes.comparisonId))
      .leftJoin(comparisonTranslations, and(eq(comparisonTranslations.comparisonId, comparisons.id),
        eq(comparisonTranslations.languageId, languageId)))
      .leftJoin(categoryTranslations, and(eq(categoryTranslations.categoryId, comparisons.categoryId),
        eq(categoryTranslations.languageId, languageId)))
      .leftJoin(contestantTranslations, and(eq(contestantTranslations.contestantId, votes.contestantId),
        eq(contestantTranslations.languageId, languageId)))
      .where(identity).orderBy(desc(votes.createdAt), desc(votes.id)).limit(50),
    db.select({
      decided: sql<number>`count(*) filter (where ${comparisons.winnerContestantId} is not null)::int`,
      correct: sql<number>`count(*) filter (where ${comparisons.winnerContestantId} = ${votes.contestantId})::int`,
    }).from(votes).innerJoin(comparisons, eq(comparisons.id, votes.comparisonId)).where(identity),
  ])
  return {
    prediction: score[0],
    history: history.map(({ slug, category, pickedId, winnerId, ...record }) => ({
      ...record, href: slug && category ? '/' + [code, category, slug].map(encodeURIComponent).join('/') : null,
      result: winnerId ? winnerId === pickedId ? 'correct' as const : 'incorrect' as const : 'pending' as const,
    })),
  }
}

export async function voterDashboard(db: Database, userId: string, languageId: string, code: string) {
  const [preferences, activity, prizes] = await Promise.all([
    voteProfile(db, userId),
    voterActivity(db, { userId }, languageId, code),
    db.select({
      id: matchupPrizeWinners.id, amount: matchupPrizeWinners.prizeAmountInr, rank: matchupPrizeWinners.rank,
      claimCode: matchupPrizeWinners.claimCode, status: matchupPrizeWinners.payoutStatus, title: comparisonTranslations.title,
    }).from(matchupPrizeWinners).leftJoin(comparisonTranslations, and(
      eq(comparisonTranslations.comparisonId, matchupPrizeWinners.comparisonId), eq(comparisonTranslations.languageId, languageId),
    )).where(eq(matchupPrizeWinners.userId, userId)).orderBy(desc(matchupPrizeWinners.createdAt)),
  ])
  return { ...preferences, ...activity, prizes }
}
