import { inPublishedPolitics } from './political-catalog'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import type { MatchupPair, MatchupProposal } from '@voting/validation'
import { ContentConflict, saveComparisonInTransaction, type Transaction } from './content'
import type { Database } from './index'
import {
  adminAuditLogs, categories, comparisons, comparisonContestants, contestants, contestantTranslations, matchupSuggestions,
} from './schema'

type Reader = Database | Transaction

export function publicRoster(db: Reader, langIds: string[], includeArchived = false) {
  const text = db.select({ name: contestantTranslations.name, introduction: contestantTranslations.introduction })
    .from(contestantTranslations)
    .where(and(eq(contestantTranslations.contestantId, contestants.id), inArray(contestantTranslations.languageId, langIds)))
    .orderBy(sql`array_position(ARRAY[${sql.join(langIds.map((id) => sql`${id}::uuid`), sql`, `)}], ${contestantTranslations.languageId})`)
    .limit(1).as('roster_text')
  const memberships = db.selectDistinct({ categoryId: comparisons.categoryId }).from(comparisonContestants)
    .innerJoin(comparisons, eq(comparisons.id, comparisonContestants.comparisonId))
    .where(and(eq(comparisonContestants.contestantId, contestants.id), eq(comparisons.status, 'PUBLISHED'),
      inPublishedPolitics(comparisons.categoryId)))
  return db.select({
    id: contestants.id, name: text.name, imageUrl: contestants.imageUrl, introduction: text.introduction,
    categoryIds: sql<string[]>`array(${memberships})`,
  })
    .from(contestants).innerJoinLateral(text, sql`true`)
    .where(includeArchived ? undefined : and(eq(contestants.status, 'PUBLISHED'), sql`exists (${memberships})`)).orderBy(asc(text.name))
}

export async function existingPair(db: Reader, pair: MatchupPair) {
  const exactMatches = db.select({ id: comparisonContestants.comparisonId }).from(comparisonContestants)
    .innerJoin(contestants, eq(contestants.id, comparisonContestants.contestantId))
    .groupBy(comparisonContestants.comparisonId)
    .having(sql`count(*) = 2 and bool_and(${contestants.status} = 'PUBLISHED') and count(*) filter (where ${inArray(comparisonContestants.contestantId, [pair.firstId, pair.secondId])}) = 2`)
  const [found] = await db.select({ id: comparisons.id }).from(comparisons)
    .innerJoin(categories, eq(categories.id, comparisons.categoryId))
    .where(and(eq(comparisons.status, 'PUBLISHED'), inPublishedPolitics(categories.id), inArray(comparisons.id, exactMatches)))
    .orderBy(desc(comparisons.isFeatured), desc(comparisons.publishedAt), asc(comparisons.id)).limit(1)
  return found?.id
}

function ordered(pair: MatchupPair) {
  return pair.firstId < pair.secondId ? pair : { firstId: pair.secondId, secondId: pair.firstId }
}

async function lockPair(tx: Transaction, pair: MatchupPair) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'matchup-suggestion:' + pair.firstId + ':' + pair.secondId}, 0))`)
}

function slugify(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
}

export function suggestMatchup(db: Database, input: MatchupProposal, account: { id: string; name: string }) {
  const { firstId, secondId } = ordered(input)
  return db.transaction(async (tx) => {
    await lockPair(tx, { firstId, secondId })
    const category = await tx.query.categories.findFirst({ where: and(eq(categories.id, input.categoryId), inPublishedPolitics(categories.id)) })
    const candidates = await tx.select({ id: contestants.id }).from(contestants)
      .where(and(inArray(contestants.id, [firstId, secondId]), eq(contestants.status, 'PUBLISHED'))).for('share')
    const publishedRoster = await tx.selectDistinct({ id: comparisonContestants.contestantId }).from(comparisonContestants)
      .innerJoin(comparisons, eq(comparisons.id, comparisonContestants.comparisonId))
      .where(and(inArray(comparisonContestants.contestantId, [firstId, secondId]), eq(comparisons.status, 'PUBLISHED'),
        inPublishedPolitics(comparisons.categoryId)))
    if (!category || candidates.length !== 2 || publishedRoster.length !== 2) {
      throw new ContentConflict('Choose a political category and two contestants from the public roster.')
    }
    const match = await existingPair(tx, { firstId, secondId })
    if (match) return { comparisonId: match, created: false }
    const pending = await tx.query.matchupSuggestions.findFirst({ where: and(
      eq(matchupSuggestions.userId, account.id), eq(matchupSuggestions.status, 'PENDING'),
      eq(matchupSuggestions.firstId, firstId), eq(matchupSuggestions.secondId, secondId),
    ) })
    if (pending) return { suggestionId: pending.id, created: false }
    const handle = slugify(account.name.includes('@') ? 'voter' : account.name).slice(0, 45).replace(/-$/, '') || 'voter'
    const [saved] = await tx.insert(matchupSuggestions).values({
      firstId, secondId, categoryId: category.id, description: input.description, userId: account.id,
      submittedBy: handle + '-' + account.id.slice(0, 6),
    }).returning({ id: matchupSuggestions.id })
    return { suggestionId: saved.id, created: true }
  })
}

export function listSuggestions(db: Database, userId?: string) {
  return db.select({
    id: matchupSuggestions.id, status: matchupSuggestions.status, firstId: matchupSuggestions.firstId,
    secondId: matchupSuggestions.secondId, categoryId: matchupSuggestions.categoryId,
    description: matchupSuggestions.description, submittedBy: matchupSuggestions.submittedBy,
    comparisonId: matchupSuggestions.comparisonId, createdAt: matchupSuggestions.createdAt,
  }).from(matchupSuggestions).where(userId ? eq(matchupSuggestions.userId, userId) : eq(matchupSuggestions.status, 'PENDING'))
    .orderBy(desc(matchupSuggestions.createdAt)).limit(80)
}

export async function suggestionAttribution(db: Database, id: string) {
  const row = await db.query.matchupSuggestions.findFirst({
    columns: { submittedBy: true },
    where: and(eq(matchupSuggestions.comparisonId, id), eq(matchupSuggestions.publishedFromSuggestion, true)),
  })
  return row?.submittedBy
}

export function reviewSuggestion(db: Database, id: string, action: 'approve' | 'reject', actor: {
  adminId: string; languageId: string; languageIds: string[];
}) {
  return db.transaction(async (tx) => {
    const pending = await tx.query.matchupSuggestions.findFirst({ where: eq(matchupSuggestions.id, id) })
    if (!pending) return undefined
    await lockPair(tx, pending)
    const [row] = await tx.select().from(matchupSuggestions).where(eq(matchupSuggestions.id, id)).for('update')
    if (row.status !== 'PENDING') throw new ContentConflict('This suggestion has already been reviewed.')
    const now = new Date()
    let comparisonId: string | null = null
    let votingEndsAt: Date | undefined
    if (action === 'approve') {
      comparisonId = await existingPair(tx, row) ?? null
      if (!comparisonId) {
        const roster = await publicRoster(tx, actor.languageIds)
        const names = [row.firstId, row.secondId].map((id) => roster.find((entry) => entry.id === id)?.name)
        if (!names[0] || !names[1]) throw new ContentConflict('Both contestants must be published before approval.')
        const title = (names[0] + ' vs ' + names[1]).slice(0, 180)
        const slug = (slugify(title).slice(0, 118).replace(/-$/, '') || 'matchup') + '-' + row.id.slice(0, 13)
        votingEndsAt = new Date(now.getTime() + 30 * 86_400_000)
        comparisonId = await saveComparisonInTransaction(tx, {
          categoryId: row.categoryId, contestantIds: [row.firstId, row.secondId],
          title, slug, description: row.description || title,
          status: 'PUBLISHED', votingStatus: 'OPEN', votingPolicy: 'CAPTCHA_GUEST', votingPolicyConfig: {},
          votingStartsAt: now, votingEndsAt, isFeatured: false, prizePoolEnabled: false,
        }, { actorId: actor.adminId, languageId: actor.languageId })
      }
    }
    const status = action === 'approve' ? 'APPROVED' : 'REJECTED'
    await tx.update(matchupSuggestions).set({
      status, comparisonId, publishedFromSuggestion: Boolean(votingEndsAt), reviewedAt: now, reviewedBy: actor.adminId,
    }).where(eq(matchupSuggestions.id, id))
    await tx.insert(adminAuditLogs).values({
      adminId: actor.adminId, action: status, entityType: 'matchup_suggestions', entityId: id,
    })
    return { status, comparisonId, votingEndsAt }
  })
}
