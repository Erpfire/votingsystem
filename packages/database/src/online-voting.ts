import { inPublishedPolitics } from './political-catalog'
import { and, asc, desc, eq, gte, inArray, or, sql } from 'drizzle-orm'
import type { ProfileUpdate, VoteRequest } from '@voting/validation'
import type { Database } from './index'
import {
  categories, comparisons, comparisonContestants, contestants, indianStates, outboxEvents, stateVoteAggregates,
  users, voteAggregates, votes,
} from './schema'

type Actor = { userId?: string; visitorHash?: string }
type VoteInput = Omit<VoteRequest, 'captchaToken'> & Actor & { comparisonId: string; captchaPassed?: boolean }
type Reader = Pick<Database, 'query' | 'select'>
type VoteRow = typeof votes.$inferSelect
type Code = 'NOT_FOUND' | 'POLL_CLOSED' | 'INVALID_STATE' | 'INVALID_CONTESTANT' |
  'SIGN_IN_REQUIRED' | 'CAPTCHA_REQUIRED' | 'ALREADY_VOTED' | 'RATE_LIMITED' | 'REQUEST_CONFLICT' | 'SESSION_REQUIRED'

export class VotingError extends Error {
  constructor(public readonly code: Code) {
    super(code)
  }
}

const voteIdentity = (actor: Actor) => or(
  actor.userId ? eq(votes.userId, actor.userId) : undefined,
  actor.visitorHash ? eq(votes.voterTokenHash, actor.visitorHash) : undefined,
)

export function selectStates(db: Reader) {
  return db.select({
    code: indianStates.code, name: indianStates.name, type: indianStates.type,
  }).from(indianStates).where(eq(indianStates.isSelectableByVoter, true)).orderBy(asc(indianStates.name))
}

async function selectableState(db: Reader, code: string) {
  return db.query.indianStates.findFirst({ columns: { code: true },
    where: and(eq(indianStates.code, code), eq(indianStates.isSelectableByVoter, true)),
  })
}

export async function votingInfo(db: Reader, id: string) {
  const [match] = await db.select({
    id: comparisons.id, votingPolicy: comparisons.votingPolicy, votingStatus: comparisons.votingStatus,
    votingStartsAt: comparisons.votingStartsAt, votingEndsAt: comparisons.votingEndsAt,
  }).from(comparisons).innerJoin(categories, eq(categories.id, comparisons.categoryId))
    .where(and(eq(comparisons.id, id), eq(comparisons.status, 'PUBLISHED'), inPublishedPolitics(categories.id)))
  return match
}

export async function readVoteResults(db: Reader, id: string) {
  const candidates = await db.select({ contestantId: comparisonContestants.contestantId, totalVotes: voteAggregates.totalVotes })
      .from(comparisonContestants).innerJoin(contestants, eq(contestants.id, comparisonContestants.contestantId))
      .leftJoin(voteAggregates, and(eq(voteAggregates.comparisonId, comparisonContestants.comparisonId),
        eq(voteAggregates.contestantId, comparisonContestants.contestantId)))
      .where(and(eq(comparisonContestants.comparisonId, id), eq(contestants.status, 'PUBLISHED')))
      .orderBy(asc(comparisonContestants.displayOrder), asc(comparisonContestants.contestantId))
  const states = await db.select({
      stateCode: indianStates.code, stateName: indianStates.name, contestantId: stateVoteAggregates.contestantId,
      totalVotes: stateVoteAggregates.totalVotes,
    }).from(stateVoteAggregates).innerJoin(indianStates, eq(indianStates.code, stateVoteAggregates.stateCode))
      .innerJoin(comparisonContestants, and(eq(comparisonContestants.comparisonId, stateVoteAggregates.comparisonId),
        eq(comparisonContestants.contestantId, stateVoteAggregates.contestantId)))
      .innerJoin(contestants, eq(contestants.id, comparisonContestants.contestantId))
      .where(and(eq(stateVoteAggregates.comparisonId, id), eq(contestants.status, 'PUBLISHED')))
      .orderBy(asc(indianStates.name), asc(stateVoteAggregates.contestantId))
  const revision = await db.query.outboxEvents.findFirst({
      columns: { id: true }, where: eq(outboxEvents.comparisonId, id), orderBy: desc(outboxEvents.id),
  })
  const match = await db.query.comparisons.findFirst({
    columns: { votingStatus: true }, where: eq(comparisons.id, id),
  })
  return {
    comparisonId: id,
    votingStatus: match?.votingStatus,
    revision: revision?.id.toString() ?? '0',
    totalVotes: candidates.reduce((total, row) => total + (row.totalVotes ?? 0n), 0n).toString(),
    contestants: candidates.map(({ contestantId, totalVotes }) => ({ contestantId, totalVotes: (totalVotes ?? 0n).toString() })),
    states: states.map((state) => ({ ...state, totalVotes: state.totalVotes.toString() })),
  }
}

export type PublicVoteResults = Awaited<ReturnType<typeof readVoteResults>>

function sameVote(prior: VoteRow, input: VoteInput) {
  return prior.comparisonId === input.comparisonId && prior.contestantId === input.contestantId
    && prior.stateCode === input.stateCode
    && (prior.userId ? prior.userId === input.userId : Boolean(input.visitorHash && prior.voterTokenHash === input.visitorHash))
}

async function existingVote(db: Reader, key: string) {
  return db.query.votes.findFirst({ where: eq(votes.idempotencyKey, key) })
}

export async function voteReplay(db: Reader, input: VoteInput) {
  const prior = await existingVote(db, input.idempotencyKey)
  if (!prior) return null
  if (!sameVote(prior, input)) throw new VotingError('REQUEST_CONFLICT')
  return prior
}

const policyNumbers = (value: unknown) => {
  const policy = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const bounded = (key: string, minimum: number, maximum: number, fallback: number) => {
    const number = policy[key]
    return typeof number === 'number' && Number.isInteger(number) && number >= minimum && number <= maximum ? number : fallback
  }
  return {
    interval: bounded('intervalSeconds', 60, 2_592_000, 86_400),
    window: bounded('windowSeconds', 60, 2_592_000, 3_600),
    maxVotes: bounded('maxVotes', 1, 100, 3),
  }
}

export const pollIsOpen = (match: { votingStatus: string; votingStartsAt: Date; votingEndsAt: Date }, now = new Date()) =>
  match.votingStatus === 'OPEN' && match.votingStartsAt <= now && match.votingEndsAt >= now

export function castVote(db: Database, input: VoteInput) {
  if (!input.userId && !input.visitorHash) throw new VotingError('SESSION_REQUIRED')
  return db.transaction(async (tx) => {
    // Serialize policy checks and writes for a matchup so parallel requests cannot both pass a limit.
    const [match] = await tx.select().from(comparisons).where(eq(comparisons.id, input.comparisonId)).for('update')
    if (!match || match.status !== 'PUBLISHED') throw new VotingError('NOT_FOUND')
    const [category] = await tx.select({ status: categories.status }).from(categories)
      .where(and(eq(categories.id, match.categoryId), inPublishedPolitics(categories.id))).for('share')
    if (!category || category.status !== 'PUBLISHED') throw new VotingError('NOT_FOUND')

    if (input.userId) {
      const [account] = await tx.select({ status: users.status, verified: users.emailVerifiedAt }).from(users)
        .where(eq(users.id, input.userId)).for('share')
      if (!account?.verified || account.status !== 'ACTIVE') throw new VotingError('SIGN_IN_REQUIRED')
    }
    if (await voteReplay(tx, input)) {
      return { created: false, results: await readVoteResults(tx, match.id) }
    }
    const now = new Date()
    if (!pollIsOpen(match, now)) throw new VotingError('POLL_CLOSED')
    if (!await selectableState(tx, input.stateCode)) throw new VotingError('INVALID_STATE')

    const [entrant] = await tx.select({ id: comparisonContestants.id }).from(comparisonContestants)
      .innerJoin(contestants, eq(contestants.id, comparisonContestants.contestantId))
      .where(and(eq(comparisonContestants.comparisonId, match.id),
        eq(comparisonContestants.contestantId, input.contestantId), eq(contestants.status, 'PUBLISHED')))
      .for('share', { of: contestants })
    if (!entrant) throw new VotingError('INVALID_CONTESTANT')

    const policy = match.votingPolicy
    if (policy === 'ONE_PER_ACCOUNT' && !input.userId) throw new VotingError('SIGN_IN_REQUIRED')
    if (policy === 'CAPTCHA_GUEST' && !input.userId && !input.captchaPassed) throw new VotingError('CAPTCHA_REQUIRED')

    const actorMatches = policy === 'ONE_PER_ACCOUNT' ? eq(votes.userId, input.userId!) : voteIdentity(input)
    const config = policyNumbers(match.votingPolicyConfig)
    const period = policy === 'ONE_PER_INTERVAL' ? config.interval : policy === 'RATE_LIMITED' ? config.window : null
    const capacity = policy === 'RATE_LIMITED' ? config.maxVotes : 1
    const prior = await tx.select({ id: votes.id }).from(votes)
      .where(and(eq(votes.comparisonId, match.id), actorMatches,
        period ? gte(votes.createdAt, new Date(now.getTime() - period * 1000)) : undefined))
      .limit(capacity)
    if (prior.length >= capacity) throw new VotingError(period ? 'RATE_LIMITED' : 'ALREADY_VOTED')

    const [record] = await tx.insert(votes).values({
      comparisonId: match.id, contestantId: input.contestantId, stateCode: input.stateCode,
      userId: input.userId, voterTokenHash: input.visitorHash, idempotencyKey: input.idempotencyKey, createdAt: now,
    }).onConflictDoNothing({ target: votes.idempotencyKey }).returning({ id: votes.id })
    if (!record) {
      if (!await voteReplay(tx, input)) throw new VotingError('REQUEST_CONFLICT')
      return { created: false, results: await readVoteResults(tx, match.id) }
    }

    await tx.insert(voteAggregates).values({
      comparisonId: match.id, contestantId: input.contestantId, onlineVotes: 1n, totalVotes: 1n,
    }).onConflictDoUpdate({
      target: [voteAggregates.comparisonId, voteAggregates.contestantId],
      set: {
        onlineVotes: sql`${voteAggregates.onlineVotes} + 1`,
        totalVotes: sql`${voteAggregates.totalVotes} + 1`, updatedAt: now,
      },
    })
    await tx.insert(stateVoteAggregates).values({
      comparisonId: match.id, contestantId: input.contestantId, stateCode: input.stateCode, totalVotes: 1n,
    }).onConflictDoUpdate({
      target: [stateVoteAggregates.comparisonId, stateVoteAggregates.contestantId, stateVoteAggregates.stateCode],
      set: { totalVotes: sql`${stateVoteAggregates.totalVotes} + 1` },
    })
    const results = await readVoteResults(tx, match.id)
    const [event] = await tx.insert(outboxEvents).values({
      comparisonId: match.id, eventType: 'VOTE_TOTAL_UPDATED', payload: results,
    }).returning({ id: outboxEvents.id })
    return { created: true, results: { ...results, revision: event.id.toString() } }
  })
}

export async function voteProfile(db: Database, userId: string) {
  return db.query.users.findFirst({
    columns: { defaultStateCode: true, emailOptIn: true, dailyReminderOptIn: true },
    where: and(eq(users.id, userId), eq(users.status, 'ACTIVE')),
  })
}

export async function updateVoteProfile(db: Database, userId: string, input: ProfileUpdate) {
  if (input.defaultStateCode && !await selectableState(db, input.defaultStateCode)) throw new VotingError('INVALID_STATE')
  const [user] = await db.update(users).set({ ...input, updatedAt: new Date() })
    .where(and(eq(users.id, userId), eq(users.status, 'ACTIVE')))
    .returning({ defaultStateCode: users.defaultStateCode, emailOptIn: users.emailOptIn, dailyReminderOptIn: users.dailyReminderOptIn })
  return user
}

export async function visitorVote(db: Reader, matchId: string, actor: Actor) {
  if (!actor.userId && !actor.visitorHash) return null
  const vote = await db.query.votes.findFirst({
    columns: { contestantId: true, stateCode: true }, where: and(eq(votes.comparisonId, matchId), voteIdentity(actor)),
    orderBy: desc(votes.createdAt),
  })
  return vote ?? null
}

export async function votedMatchups(db: Database, comparisonIds: string[], actor: Actor) {
  if ((!actor.userId && !actor.visitorHash) || !comparisonIds.length) return []
  return db.selectDistinct({ comparisonId: votes.comparisonId }).from(votes)
    .where(and(inArray(votes.comparisonId, comparisonIds), voteIdentity(actor)))
}
