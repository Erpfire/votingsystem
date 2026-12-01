import { and, asc, eq } from 'drizzle-orm'
import type { Database } from './index'
import {
  comparisons, comparisonTranslations, comparisonContestants, contestants, contestantTranslations,
  languages, voteAggregates,
} from './schema'

export async function defaultLocale(db: Database) {
  const locale = await db.query.languages.findFirst({
    columns: { id: true, code: true, direction: true },
    where: and(eq(languages.isEnabled, true), eq(languages.isDefault, true)),
  })
  if (!locale) throw new Error('No default language is configured. Run the database seed.')
  return locale
}

export async function featuredComparison(db: Database, languageId: string) {
  const [matchup] = await db.select({
    id: comparisons.id,
    title: comparisonTranslations.title,
    description: comparisonTranslations.description,
  }).from(comparisons).innerJoin(comparisonTranslations, and(
    eq(comparisonTranslations.comparisonId, comparisons.id),
    eq(comparisonTranslations.languageId, languageId),
  )).where(and(eq(comparisons.isFeatured, true), eq(comparisons.status, 'PUBLISHED')))
    .orderBy(asc(comparisons.createdAt), asc(comparisons.id)).limit(1)

  if (!matchup) return null

  const candidates = await db.select({
    id: contestants.id,
    imageUrl: contestants.imageUrl,
    name: contestantTranslations.name,
    totalVotes: voteAggregates.totalVotes,
  }).from(comparisonContestants)
    .innerJoin(contestants, eq(contestants.id, comparisonContestants.contestantId))
    .innerJoin(contestantTranslations, and(
      eq(contestantTranslations.contestantId, contestants.id),
      eq(contestantTranslations.languageId, languageId),
    ))
    .leftJoin(voteAggregates, and(
      eq(voteAggregates.comparisonId, comparisonContestants.comparisonId),
      eq(voteAggregates.contestantId, comparisonContestants.contestantId),
    ))
    .where(and(eq(comparisonContestants.comparisonId, matchup.id), eq(contestants.status, 'PUBLISHED')))
    .orderBy(asc(comparisonContestants.displayOrder), asc(contestants.id))

  return { ...matchup, candidates }
}
