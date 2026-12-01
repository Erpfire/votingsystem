import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import type { Database } from './index'
import {
  categories, categoryTranslations, comparisons, comparisonTranslations, comparisonContestants,
  contestants, contestantTranslations, languages, voteAggregates,
} from './schema'

export async function defaultLocale(db: Database) {
  const locale = await db.query.languages.findFirst({
    columns: { id: true, code: true, direction: true },
    where: and(eq(languages.isEnabled, true), eq(languages.isDefault, true)),
  })
  if (!locale) throw new Error('No default language is configured. Run the database seed.')
  return locale
}

const localizedCategory = {
  id: categories.id, slug: categoryTranslations.slug, name: categoryTranslations.name,
  description: categoryTranslations.description,
}
const localizedComparison = {
  id: comparisons.id, title: comparisonTranslations.title, slug: comparisonTranslations.slug,
  description: comparisonTranslations.description, category: localizedCategory,
  votingStartsAt: comparisons.votingStartsAt, votingEndsAt: comparisons.votingEndsAt,
  votingStatus: comparisons.votingStatus, votingPolicy: comparisons.votingPolicy,
  isFeatured: comparisons.isFeatured, seoTitle: comparisonTranslations.seoTitle,
  seoDescription: comparisonTranslations.seoDescription,
}
const localizedContestant = {
  id: contestants.id, imageUrl: contestants.imageUrl, accentColor: contestants.accentColor, stats: contestants.stats,
  name: contestantTranslations.name, introduction: contestantTranslations.introduction,
  description: contestantTranslations.description, sections: contestantTranslations.sections,
  specifications: contestantTranslations.specifications, totalVotes: voteAggregates.totalVotes,
}

export function publicCategories(db: Database, languageId: string) {
  return db.select(localizedCategory).from(categories)
    .innerJoin(categoryTranslations, and(eq(categoryTranslations.categoryId, categories.id), eq(categoryTranslations.languageId, languageId)))
    .where(eq(categories.status, 'PUBLISHED')).orderBy(asc(categories.sortOrder), asc(categoryTranslations.name))
}

export async function publicComparisons(db: Database, languageId: string, filter: {
  category?: string; slug?: string; featured?: boolean; search?: string; sort?: 'recent' | 'popular' | 'trending';
  page?: number; limit?: number;
} = {}) {
  const limit = filter.limit ?? 40
  const popular = sql`(select coalesce(sum(${voteAggregates.totalVotes}), 0) from ${voteAggregates} where ${voteAggregates.comparisonId} = ${comparisons.id})`
  const matches = await db.select(localizedComparison).from(comparisons)
    .innerJoin(comparisonTranslations, and(eq(comparisonTranslations.comparisonId, comparisons.id), eq(comparisonTranslations.languageId, languageId)))
    .innerJoin(categories, eq(categories.id, comparisons.categoryId))
    .innerJoin(categoryTranslations, and(eq(categoryTranslations.categoryId, categories.id), eq(categoryTranslations.languageId, languageId)))
    .where(and(
      eq(comparisons.status, 'PUBLISHED'), eq(categories.status, 'PUBLISHED'),
      filter.featured ? eq(comparisons.isFeatured, true) : undefined,
      filter.category ? eq(categoryTranslations.slug, filter.category) : undefined,
      filter.slug ? eq(comparisonTranslations.slug, filter.slug) : undefined,
      filter.search ? sql`strpos(lower(${comparisonTranslations.title}), lower(${filter.search})) > 0` : undefined,
    )).orderBy(
      filter.sort === 'popular' || filter.sort === 'trending' ? desc(popular) : desc(comparisons.isFeatured),
      desc(comparisons.publishedAt), asc(comparisons.id),
    ).limit(limit).offset(((filter.page ?? 1) - 1) * limit)

  if (!matches.length) return []
  const candidates = await db.select({ comparisonId: comparisonContestants.comparisonId, ...localizedContestant })
    .from(comparisonContestants)
    .innerJoin(contestants, eq(contestants.id, comparisonContestants.contestantId))
    .innerJoin(contestantTranslations, and(eq(contestantTranslations.contestantId, contestants.id),
      eq(contestantTranslations.languageId, languageId)))
    .leftJoin(voteAggregates, and(eq(voteAggregates.comparisonId, comparisonContestants.comparisonId),
      eq(voteAggregates.contestantId, contestants.id)))
    .where(and(inArray(comparisonContestants.comparisonId, matches.map(({ id }) => id)), eq(contestants.status, 'PUBLISHED')))
    .orderBy(asc(comparisonContestants.displayOrder), asc(contestants.id))
  const byMatch = candidates.reduce((matches, candidate) => {
    const group = matches.get(candidate.comparisonId) ?? []
    group.push(candidate)
    matches.set(candidate.comparisonId, group)
    return matches
  }, new Map<string, typeof candidates>())
  return matches.map((match) => ({ ...match, candidates: byMatch.get(match.id) ?? [] }))
}

export type PublicComparison = Awaited<ReturnType<typeof publicComparisons>>[number]

export async function featuredComparison(db: Database, languageId: string) {
  return (await publicComparisons(db, languageId, { featured: true, limit: 1 }))[0] ?? null
}
