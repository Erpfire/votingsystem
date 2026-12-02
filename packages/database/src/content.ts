import { inPublishedPolitics, politicsCategoryId } from './political-catalog'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import type { CategoryInput, ComparisonInput, ContestantInput } from '@voting/validation'
import type { Database } from './index'
import {
  adminAuditLogs, categories, categoryTranslations, comparisons, comparisonTranslations, comparisonContestants,
  contestants, contestantTranslations, voteAggregates, voteBatches, votes,
} from './schema'

export type ContentKind = 'categories' | 'contestants' | 'comparisons'
export class ContentConflict extends Error {}
const tables = { categories, contestants, comparisons }
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]
type Context = { actorId: string; languageId: string; id?: string }

export async function contentIndex(db: Database, languageId: string) {
  const [categoryList, contestantList, comparisonList, membership] = await Promise.all([
    db.select({ record: categories, translation: categoryTranslations }).from(categories)
      .leftJoin(categoryTranslations, and(eq(categoryTranslations.categoryId, categories.id), eq(categoryTranslations.languageId, languageId)))
      .orderBy(asc(categories.sortOrder), asc(categories.createdAt)),
    db.select({ record: contestants, translation: contestantTranslations }).from(contestants)
      .leftJoin(contestantTranslations, and(eq(contestantTranslations.contestantId, contestants.id), eq(contestantTranslations.languageId, languageId)))
      .orderBy(asc(contestants.createdAt)),
    db.select({ record: comparisons, translation: comparisonTranslations }).from(comparisons)
      .leftJoin(comparisonTranslations, and(eq(comparisonTranslations.comparisonId, comparisons.id), eq(comparisonTranslations.languageId, languageId)))
      .orderBy(asc(comparisons.createdAt)),
    db.select().from(comparisonContestants).orderBy(asc(comparisonContestants.displayOrder)),
  ])
  return { categories: categoryList, contestants: contestantList, comparisons: comparisonList, membership }
}

async function audit(tx: Transaction, actorId: string, kind: ContentKind, id: string, action: string) {
  await tx.insert(adminAuditLogs).values({ adminId: actorId, action, entityType: kind, entityId: id })
}

export function saveCategory(db: Database, input: CategoryInput, context: Context, imageKey?: string) {
  return db.transaction(async (tx) => {
    const { actorId, languageId, id } = context
    const { status, sortOrder, name, slug, description } = input
    const parentId = input.parentId ?? (status === 'PUBLISHED' && id !== politicsCategoryId ? politicsCategoryId : null)
    if (id === politicsCategoryId && (parentId || status !== 'PUBLISHED')) {
      throw new ContentConflict('Keep Politics published as the root category.')
    }
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('voting-category-tree'))`)
    const translation = { name, slug, description }
    if (parentId && id) {
      let ancestor: string | null = parentId
      const visited = new Set([id])
      while (ancestor) {
        if (visited.has(ancestor)) throw new ContentConflict('Category parents cannot form a loop.')
        visited.add(ancestor)
        const row: { parentId: string | null } | undefined = await tx.query.categories.findFirst({
          columns: { parentId: true }, where: eq(categories.id, ancestor),
        })
        ancestor = row?.parentId ?? null
      }
    }
    if (status === 'PUBLISHED' && parentId && !await tx.query.categories.findFirst({
      where: and(eq(categories.id, parentId), inPublishedPolitics(categories.id)),
    })) throw new ContentConflict('Publish this category under Politics.')
    const data = { parentId, status, sortOrder, updatedAt: new Date(),
      ...(imageKey ? { imageKey, imageUrl: '/media/' + imageKey } : {}),
    }
    const [saved] = id ? await tx.update(categories).set(data).where(eq(categories.id, id)).returning()
      : await tx.insert(categories).values(data).returning()
    if (!saved) return null
    await tx.insert(categoryTranslations).values({ categoryId: saved.id, languageId, ...translation })
      .onConflictDoUpdate({ target: [categoryTranslations.categoryId, categoryTranslations.languageId], set: translation })
    await audit(tx, actorId, 'categories', saved.id, id ? 'UPDATE' : 'CREATE')
    return saved.id
  })
}

export function saveContestant(db: Database, input: ContestantInput, context: Context, imageKey?: string) {
  return db.transaction(async (tx) => {
    const { actorId, languageId, id } = context
    const { name, introduction, description, sections, status, accentColor, stats } = input
    const data = { status, accentColor, stats, updatedAt: new Date(),
      ...(imageKey ? { imageKey, imageUrl: '/media/' + imageKey } : {}),
    }
    const [saved] = id ? await tx.update(contestants).set(data).where(eq(contestants.id, id)).returning()
      : await tx.insert(contestants).values(data).returning()
    if (!saved) return null
    const translation = { name, introduction, description, sections, isManuallyEdited: true }
    await tx.insert(contestantTranslations).values({ contestantId: saved.id, languageId, ...translation })
      .onConflictDoUpdate({ target: [contestantTranslations.contestantId, contestantTranslations.languageId], set: translation })
    await audit(tx, actorId, 'contestants', saved.id, id ? 'UPDATE' : 'CREATE')
    return saved.id
  })
}

export function saveComparison(db: Database, input: ComparisonInput, context: Context) {
  return db.transaction((tx) => saveComparisonInTransaction(tx, input, context))
}

export async function saveComparisonInTransaction(tx: Transaction, input: ComparisonInput, context: Context) {
  const { actorId, languageId, id } = context
  const { contestantIds, title, slug, description, ...fields } = input
  const [existing] = id ? await tx.select().from(comparisons).where(eq(comparisons.id, id)).for('update') : []
  if (id && !existing) return null
  if (existing?.closedProcessedAt && fields.votingStatus !== 'CLOSED') {
    throw new ContentConflict('Voting is final once results and prizes have been assigned.')
  }
  const activeCategory = await tx.query.categories.findFirst({ where: eq(categories.id, fields.categoryId) })
  const selected = await tx.query.contestants.findMany({ where: inArray(contestants.id, contestantIds) })
  if (!activeCategory || selected.length !== contestantIds.length) throw new ContentConflict('Choose existing content.')
  const politicalCategory = fields.status === 'PUBLISHED' && await tx.query.categories.findFirst({
    columns: { id: true }, where: and(eq(categories.id, fields.categoryId), inPublishedPolitics(categories.id)),
  })
  if (fields.status === 'PUBLISHED' && (!politicalCategory
    || selected.some((contestant) => contestant.status !== 'PUBLISHED'))) {
    throw new ContentConflict('Choose a published political category and published contestants.')
  }
  const now = new Date()
  const data = { ...fields, updatedAt: now, publishedAt: fields.status === 'PUBLISHED' ? (existing?.publishedAt ?? now) : null }
  const [saved] = id ? await tx.update(comparisons).set(data).where(eq(comparisons.id, id)).returning()
    : await tx.insert(comparisons).values({ ...data, createdBy: actorId }).returning()

  const translation = { title, slug, description, isManuallyEdited: true }
  await tx.insert(comparisonTranslations).values({ comparisonId: saved.id, languageId, ...translation }).onConflictDoUpdate({
    target: [comparisonTranslations.comparisonId, comparisonTranslations.languageId], set: translation,
  })
  await writeMembership(tx, saved, contestantIds)
  await audit(tx, actorId, 'comparisons', saved.id, id ? 'UPDATE' : 'CREATE')
  return saved.id
}

async function writeMembership(tx: Transaction, match: typeof comparisons.$inferSelect, contestantIds: string[]) {
  const old = await tx.query.comparisonContestants.findMany({
    where: eq(comparisonContestants.comparisonId, match.id), orderBy: [asc(comparisonContestants.displayOrder)],
  })
  if (match.closedProcessedAt && (old.length !== contestantIds.length
    || old.some((entrant, index) => entrant.contestantId !== contestantIds[index]))) {
    throw new ContentConflict('The contestant list is final after closing.')
  }
  const removed = old.filter((entrant) => !contestantIds.includes(entrant.contestantId)).map((entrant) => entrant.contestantId)
  if (removed.length) {
    const [pastVote, pastBatch] = await Promise.all([
      tx.query.votes.findFirst({ where: and(eq(votes.comparisonId, match.id), inArray(votes.contestantId, removed)) }),
      tx.query.voteBatches.findFirst({ where: and(eq(voteBatches.comparisonId, match.id), inArray(voteBatches.contestantId, removed)) }),
    ])
    if (pastVote || pastBatch || (match.winnerContestantId && removed.includes(match.winnerContestantId))) {
      throw new ContentConflict('Contestants with recorded votes or batches must stay on the matchup.')
    }
    await tx.delete(voteAggregates).where(and(
      eq(voteAggregates.comparisonId, match.id), inArray(voteAggregates.contestantId, removed),
    ))
    await tx.delete(comparisonContestants).where(and(
      eq(comparisonContestants.comparisonId, match.id), inArray(comparisonContestants.contestantId, removed),
    ))
  }
  const entrants = contestantIds.map((contestantId, displayOrder) => ({ comparisonId: match.id, contestantId, displayOrder }))
  await tx.insert(comparisonContestants).values(entrants).onConflictDoUpdate({
    target: [comparisonContestants.comparisonId, comparisonContestants.contestantId],
    set: { displayOrder: sql`excluded.display_order` },
  })
  await tx.insert(voteAggregates).values(entrants).onConflictDoNothing()
}

export function replaceComparisonContestants(db: Database, id: string, contestantIds: string[], actorId: string) {
  return db.transaction(async (tx) => {
    const [match] = await tx.select().from(comparisons).where(eq(comparisons.id, id)).for('update')
    if (!match) return false
    const selected = await tx.select().from(contestants).where(inArray(contestants.id, contestantIds)).for('share')
    if (selected.length !== contestantIds.length) throw new ContentConflict('Choose existing contestants.')
    if (match.status === 'PUBLISHED' && selected.some(({ status }) => status !== 'PUBLISHED')) {
      throw new ContentConflict('Publish each selected contestant first.')
    }
    await writeMembership(tx, match, contestantIds)
    await tx.update(comparisons).set({ updatedAt: new Date() }).where(eq(comparisons.id, id))
    await audit(tx, actorId, 'comparisons', id, 'UPDATE_CONTESTANTS')
    return true
  })
}

export function archiveContent(db: Database, kind: ContentKind, id: string, actorId: string) {
  if (kind === 'categories' && id === politicsCategoryId) throw new ContentConflict('Keep Politics published as the root category.')
  const table = tables[kind]
  return db.transaction(async (tx) => {
    const [saved] = await tx.update(table).set({ status: 'ARCHIVED', updatedAt: new Date() })
      .where(eq(table.id, id)).returning({ id: table.id })
    if (!saved) return false
    await audit(tx, actorId, kind, id, 'ARCHIVE')
    return true
  })
}
