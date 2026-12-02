import { and, eq, inArray, sql } from 'drizzle-orm'
import { seedEnv } from '@voting/validation'
import {
  createDatabase, hashPassword, users, indianStates, languages, categories, categoryTranslations,
  contestants, contestantTranslations, comparisons, comparisonTranslations, comparisonContestants,
  voteAggregates, findAccountByEmail,
} from './index'
import { indianStateData, initialLanguages } from './reference-data'
import { seedElectionMatchups } from './seed-matchups'
import { starterText } from './seed-political-text'
import { politicsCategoryId as politics } from './political-catalog'

const { BOOTSTRAP_ADMIN_EMAIL: email, BOOTSTRAP_ADMIN_PASSWORD: password, BOOTSTRAP_ADMIN_NAME: name } =
  seedEnv.parse(process.env)
const { db, pool } = createDatabase()

const elections = 'd585c830-03da-4437-8b47-bcdc075f2a7a'
const launch = '9654d7ed-8cb7-446d-b43b-d6d17dc989cb'

const candidates = [
  {
    id: 'a7c6b673-c47d-4b44-9b34-fa5d5295b667',
    imageUrl: '/candidates/narendra-modi.svg',
    accentColor: '#c87b31',
    terms: 3,
  },
  {
    id: 'c7204e61-6f5a-45e2-8a2c-a99c668501e0',
    imageUrl: '/candidates/rahul-gandhi.svg',
    accentColor: '#489a82',
    terms: 5,
  },
] as const

try {
  await db.transaction(async (tx) => {
    let admin = await findAccountByEmail(tx, email)
    if (!admin) {
      await tx.insert(users).values({
        email, name, passwordHash: await hashPassword(password), emailVerifiedAt: new Date(), role: 'SUPER_ADMIN',
      }).onConflictDoNothing({ target: users.email })
      admin = await findAccountByEmail(tx, email)
    }
    if (!admin || admin.role !== 'SUPER_ADMIN' || !admin.emailVerifiedAt || admin.status !== 'ACTIVE') {
      throw new Error('Bootstrap email must be unused or belong to an active, verified super admin.')
    }

    await tx.insert(indianStates).values(indianStateData).onConflictDoNothing()
    const existingLanguages = await tx.query.languages.findMany()
    const hasDefault = existingLanguages.some((language) => language.isDefault)
    const hasFallback = existingLanguages.some((language) => language.isFallback)
    await tx.insert(languages).values(initialLanguages.map(([code, languageName, nativeName, direction], sortOrder) => ({
      code,
      name: languageName,
      nativeName,
      direction,
      sortOrder,
      isDefault: code === 'en' && !hasDefault,
      isFallback: code === 'en' && !hasFallback,
      isEnabled: true,
    }))).onConflictDoNothing({ target: languages.code })
    // Upgrade untouched legacy presets and honor every saved admin preference on later runs.
    await tx.update(languages).set({ isEnabled: true, updatedAt: new Date() }).where(and(
      inArray(languages.code, initialLanguages.map(([code]) => code)),
      eq(languages.isEnabled, false), eq(languages.updatedAt, languages.createdAt),
    ))

    await tx.insert(categories).values([
      { id: politics, status: 'PUBLISHED', sortOrder: 0 },
      { id: elections, parentId: politics, status: 'PUBLISHED', sortOrder: 1 },
    ]).onConflictDoNothing()

    await tx.insert(contestants).values(candidates.map(({ id, imageUrl, accentColor }) => ({
      id, imageUrl, accentColor,
    }))).onConflictDoNothing()
    for (const candidate of candidates) {
      await tx.update(contestants).set({ stats: [{
        key: 'lok-sabha-terms', label: 'Lok Sabha terms through 2024', value: candidate.terms, max: 5,
      }] }).where(and(eq(contestants.id, candidate.id), sql`${contestants.stats} = '[]'::jsonb`,
        eq(contestants.updatedAt, contestants.createdAt)))
    }

    await tx.insert(comparisons).values({
      id: launch,
      categoryId: politics,
      status: 'PUBLISHED',
      isFeatured: true,
      votingPolicy: 'CAPTCHA_GUEST',
      votingStartsAt: new Date('2026-12-01T00:00:00+05:30'),
      votingEndsAt: new Date('2027-01-05T23:59:59+05:30'),
      publishedAt: new Date(),
      createdBy: admin.id,
    }).onConflictDoNothing()

    for (const language of await tx.query.languages.findMany()) {
      const localized = starterText(language.code)
      if (!localized) continue
      await tx.insert(categoryTranslations).values([
        { categoryId: politics, languageId: language.id, name: localized.politics, slug: 'politics' },
        { categoryId: elections, languageId: language.id, name: localized.elections, slug: 'elections' },
      ]).onConflictDoNothing()
      const [title, description] = localized.launch
      await tx.insert(comparisonTranslations).values({
        comparisonId: launch, languageId: language.id, title, description, slug: 'narendra-modi-vs-rahul-gandhi',
      }).onConflictDoNothing()
      await tx.insert(contestantTranslations).values(candidates.map(({ id }, index) => {
        const [name, introduction, description] = localized.launchCandidates[index]
        return { contestantId: id, languageId: language.id, name, introduction, description }
      })).onConflictDoNothing()
    }

    await tx.insert(comparisonContestants).values(candidates.map(({ id }, displayOrder) => ({
      comparisonId: launch, contestantId: id, displayOrder,
    }))).onConflictDoNothing()
    await tx.insert(voteAggregates).values(candidates.map(({ id }) => ({
      comparisonId: launch, contestantId: id,
    }))).onConflictDoNothing()
    await seedElectionMatchups(tx, elections, admin.id)
  })
  console.log('Reference data and bootstrap administrator are ready')
} finally {
  await pool.end()
}
