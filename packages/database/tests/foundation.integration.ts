import { randomUUID } from 'node:crypto'
import { eq, sql } from 'drizzle-orm'
import { emailAddress } from '@voting/validation'
import { afterAll, describe, expect, it } from 'vitest'
import {
  authenticateAccount, completeRegistration, createDatabase, defaultLocale, emailVerificationTokens,
  comparisons, featuredComparison, findAccountByEmail, issueVerificationToken, voteAggregates, votes,
} from '../src'
import { deleteTestAccount, expireTestVerification } from './fixtures'

const { db, pool } = createDatabase()
afterAll(() => pool.end())

describe('PostgreSQL foundation', () => {
  it('contains the launched comparison, references, and bootstrap super admin', async () => {
    const states = await db.query.indianStates.findMany()
    expect(states.filter((state) => state.type === 'STATE' && state.isSelectableByVoter)).toHaveLength(28)
    expect(states.filter((state) => state.type === 'UT' && state.isSelectableByVoter)).toHaveLength(8)
    expect(states.filter((state) => !state.isSelectableByVoter)).toMatchObject([{ code: 'UNSPEC', type: 'OTHER' }])

    const locale = await defaultLocale(db)
    expect(locale).toMatchObject({ code: 'en', direction: 'ltr' })
    expect(await db.query.languages.findMany()).toHaveLength(10)
    expect(await db.query.languages.findFirst({ where: (language) => eq(language.code, 'hi') }))
      .toMatchObject({ isEnabled: true })
    const matchup = await featuredComparison(db, locale.id)
    expect(matchup?.title).toBe('Narendra Modi vs Rahul Gandhi')
    expect(matchup?.candidates.map(({ name }) => name)).toEqual(['Narendra Modi', 'Rahul Gandhi'])
    expect(matchup?.candidates.every(({ totalVotes }) => typeof totalVotes === 'bigint')).toBe(true)
    expect(await db.query.comparisons.findMany({ where: eq(comparisons.isFeatured, true) })).toMatchObject([
      { isFeatured: true, votingPolicy: 'CAPTCHA_GUEST', status: 'PUBLISHED' },
    ])
    expect(await findAccountByEmail(db, emailAddress.parse(process.env.BOOTSTRAP_ADMIN_EMAIL))).toMatchObject({
      role: 'SUPER_ADMIN', status: 'ACTIVE', emailVerifiedAt: expect.any(Date),
    })
    expect(await pool.query('show timezone')).toMatchObject({ rows: [{ TimeZone: 'UTC' }] })
  })

  it('enforces the database rules for online state and authoritative aggregate totals', async () => {
    const seeded = await featuredComparison(db, (await defaultLocale(db)).id)
    const comparisonId = seeded!.id
    const contestantId = seeded!.candidates[0].id
    for (const [stateCode, code] of [['UNSPEC', '23514'], ['MISSING', '23503']]) {
      const operation = db.transaction(async (tx) => {
        await tx.insert(votes).values({ comparisonId, contestantId, stateCode, idempotencyKey: randomUUID() })
        tx.rollback()
      })
      await expect(operation).rejects.toMatchObject({ cause: { code } })
    }
    const inconsistentAggregate = db.transaction(async (tx) => {
      await tx.update(voteAggregates).set({ totalVotes: sql`${voteAggregates.totalVotes} + 1` })
        .where(sql`comparison_id = ${comparisonId} AND contestant_id = ${contestantId}`)
      tx.rollback()
    })
    await expect(inconsistentAggregate).rejects.toMatchObject({ cause: { code: '23514' } })
  })

  it('stores digests and consumes at most one verification when links race', async () => {
    const email = 'verification-' + randomUUID() + '@example.test'
    const password = 'A local test password'
    const name = 'Registered Voter'
    try {
      const first = await issueVerificationToken(db, email)
      const second = await issueVerificationToken(db, email)
      const stored = await db.query.emailVerificationTokens.findMany({
        where: eq(emailVerificationTokens.email, email),
      })
      expect(stored).toHaveLength(2)
      expect(stored.map(({ digest }) => digest)).not.toContain(first)
      expect(stored.map(({ digest }) => digest)).not.toContain(second)
      expect(await authenticateAccount(db, email, password)).toBeNull()
      const result = await Promise.all([first, second].map((token) =>
        completeRegistration(db, { token, password, name }),
      ))
      expect(result.filter(Boolean)).toHaveLength(1)
      expect(await authenticateAccount(db, email, password)).toMatchObject({ email, name })
      expect(await completeRegistration(db, { token: first, password, name })).toBe(false)
      expect(await completeRegistration(db, { token: second, password, name })).toBe(false)
    } finally {
      await deleteTestAccount(email)
    }
  })

  it('rejects expired verification links', async () => {
    const email = 'expired-' + randomUUID() + '@example.test'
    try {
      const token = await expireTestVerification(email)
      expect(await completeRegistration(db, {
        token, name: 'Expired Link', password: 'A local test password',
      })).toBe(false)
      expect(await findAccountByEmail(db, email)).toBeUndefined()
    } finally {
      await deleteTestAccount(email)
    }
  })
})
