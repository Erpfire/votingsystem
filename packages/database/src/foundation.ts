import { inPublishedPolitics } from './political-catalog'
import { and, asc, desc, eq, inArray, sql, type AnyColumn } from 'drizzle-orm'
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

type LanguagePriority = string | string[]
const languageList = (language: LanguagePriority) => Array.isArray(language) ? language : [language]
function priority(column: AnyColumn, ids: string[]) {
  return sql`array_position(ARRAY[${sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `)}], ${column})`
}

function categoryText(db: Database, ids: string[]) {
  return db.select({
    languageId: categoryTranslations.languageId, slug: categoryTranslations.slug, name: categoryTranslations.name,
    description: categoryTranslations.description, seoTitle: categoryTranslations.seoTitle,
    seoDescription: categoryTranslations.seoDescription,
  }).from(categoryTranslations).where(and(eq(categoryTranslations.categoryId, categories.id),
    inArray(categoryTranslations.languageId, ids),
  )).orderBy(priority(categoryTranslations.languageId, ids)).limit(1).as('category_text')
}

export function publicCategories(db: Database, locale: LanguagePriority) {
  const text = categoryText(db, languageList(locale))
  return db.select({ id: categories.id, languageId: text.languageId, slug: text.slug, name: text.name,
    description: text.description, seoTitle: text.seoTitle, seoDescription: text.seoDescription, imageUrl: categories.imageUrl,
  }).from(categories).innerJoinLateral(text, sql`true`)
    .where(inPublishedPolitics(categories.id)).orderBy(asc(categories.sortOrder), asc(text.name))
}

export async function publicComparisons(db: Database, locale: LanguagePriority, filter: {
  category?: string; categoryId?: string; slug?: string; id?: string; featured?: boolean; search?: string;
  sort?: 'recent' | 'popular' | 'trending'; page?: number; limit?: number;
} = {}) {
  const ids = languageList(locale)
  const limit = filter.limit ?? 40
  const category = categoryText(db, ids)
  const text = db.select({
    languageId: comparisonTranslations.languageId, title: comparisonTranslations.title, slug: comparisonTranslations.slug,
    description: comparisonTranslations.description, seoTitle: comparisonTranslations.seoTitle,
    seoDescription: comparisonTranslations.seoDescription,
  }).from(comparisonTranslations).where(and(eq(comparisonTranslations.comparisonId, comparisons.id),
    inArray(comparisonTranslations.languageId, ids),
  )).orderBy(priority(comparisonTranslations.languageId, ids)).limit(1).as('comparison_text')
  const popular = sql`(select coalesce(sum(${voteAggregates.totalVotes}), 0) from ${voteAggregates} where ${voteAggregates.comparisonId} = ${comparisons.id})`
  const matches = await db.select({
    id: comparisons.id, languageId: text.languageId, title: text.title, slug: text.slug, description: text.description,
    seoTitle: text.seoTitle, seoDescription: text.seoDescription, isFeatured: comparisons.isFeatured,
    votingStartsAt: comparisons.votingStartsAt, votingEndsAt: comparisons.votingEndsAt,
    votingStatus: comparisons.votingStatus, votingPolicy: comparisons.votingPolicy,
    category: { id: categories.id, slug: category.slug, name: category.name, description: category.description },
  }).from(comparisons).innerJoinLateral(text, sql`true`)
    .innerJoin(categories, eq(categories.id, comparisons.categoryId)).innerJoinLateral(category, sql`true`)
    .where(and(
      eq(comparisons.status, 'PUBLISHED'), inPublishedPolitics(categories.id),
      filter.id ? eq(comparisons.id, filter.id) : undefined,
      filter.featured ? eq(comparisons.isFeatured, true) : undefined,
      filter.category ? eq(category.slug, filter.category) : undefined,
      filter.categoryId ? eq(categories.id, filter.categoryId) : undefined,
      filter.slug ? eq(text.slug, filter.slug) : undefined,
      filter.search ? sql`strpos(lower(${text.title}), lower(${filter.search})) > 0` : undefined,
    )).orderBy(
      filter.sort === 'popular' || filter.sort === 'trending' ? desc(popular) : desc(comparisons.isFeatured),
      desc(comparisons.publishedAt), asc(comparisons.id),
    ).limit(limit).offset(((filter.page ?? 1) - 1) * limit)

  if (!matches.length) return []
  const profile = db.select({
    name: contestantTranslations.name, introduction: contestantTranslations.introduction,
    description: contestantTranslations.description, sections: contestantTranslations.sections,
    specifications: contestantTranslations.specifications,
  }).from(contestantTranslations).where(and(eq(contestantTranslations.contestantId, contestants.id),
    inArray(contestantTranslations.languageId, ids),
  )).orderBy(priority(contestantTranslations.languageId, ids)).limit(1).as('profile_text')
  const candidates = await db.select({
    comparisonId: comparisonContestants.comparisonId, id: contestants.id, imageUrl: contestants.imageUrl,
    accentColor: contestants.accentColor, stats: contestants.stats, name: profile.name, introduction: profile.introduction,
    description: profile.description, sections: profile.sections, specifications: profile.specifications,
    totalVotes: voteAggregates.totalVotes,
  }).from(comparisonContestants)
    .innerJoin(contestants, eq(contestants.id, comparisonContestants.contestantId))
    .innerJoinLateral(profile, sql`true`)
    .leftJoin(voteAggregates, and(eq(voteAggregates.comparisonId, comparisonContestants.comparisonId),
      eq(voteAggregates.contestantId, contestants.id)))
    .where(and(inArray(comparisonContestants.comparisonId, matches.map(({ id }) => id)), eq(contestants.status, 'PUBLISHED')))
    .orderBy(asc(comparisonContestants.displayOrder), asc(contestants.id))
  const byMatch = new Map<string, typeof candidates>()
  for (const candidate of candidates) {
    const group = byMatch.get(candidate.comparisonId) ?? []
    group.push(candidate)
    byMatch.set(candidate.comparisonId, group)
  }
  return matches.map((match) => ({ ...match, candidates: byMatch.get(match.id) ?? [] }))
}

export type PublicComparison = Awaited<ReturnType<typeof publicComparisons>>[number]

export async function featuredComparison(db: Database, locale: LanguagePriority) {
  return (await publicComparisons(db, locale, { featured: true, limit: 1 }))[0] ?? null
}
