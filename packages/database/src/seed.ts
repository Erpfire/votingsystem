import { seedEnv } from '@voting/validation'
import {
  createDatabase, hashPassword, users, indianStates, languages, categories, categoryTranslations,
  contestants, contestantTranslations, comparisons, comparisonTranslations, comparisonContestants,
  voteAggregates, findAccountByEmail,
} from './index'
import { indianStateData, initialLanguages } from './reference-data'

const { BOOTSTRAP_ADMIN_EMAIL: email, BOOTSTRAP_ADMIN_PASSWORD: password, BOOTSTRAP_ADMIN_NAME: name } =
  seedEnv.parse(process.env)
const { db, pool } = createDatabase()

const politics = 'c141a52b-c673-426b-a539-c12c42541eaf'
const technology = '5f2bb1bd-038a-416f-b73a-0031af6e6ae1'
const launch = '9654d7ed-8cb7-446d-b43b-d6d17dc989cb'

const candidates = [
  {
    id: 'a7c6b673-c47d-4b44-9b34-fa5d5295b667',
    imageUrl: '/candidates/narendra-modi.svg',
    accentColor: '#c87b31',
    en: 'Narendra Modi',
    hi: 'नरेंद्र मोदी',
  },
  {
    id: 'c7204e61-6f5a-45e2-8a2c-a99c668501e0',
    imageUrl: '/candidates/rahul-gandhi.svg',
    accentColor: '#489a82',
    en: 'Rahul Gandhi',
    hi: 'राहुल गांधी',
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
      isEnabled: code === 'en' || code === 'hi',
    }))).onConflictDoNothing({ target: languages.code })

    await tx.insert(categories).values([
      { id: politics, status: 'PUBLISHED', sortOrder: 0 },
      { id: technology, status: 'PUBLISHED', sortOrder: 1 },
    ]).onConflictDoNothing()

    await tx.insert(contestants).values(candidates.map(({ id, imageUrl, accentColor }) => ({
      id, imageUrl, accentColor,
    }))).onConflictDoNothing()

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

    const localeData = {
      en: {
        politics: 'Politics',
        technology: 'Technology',
        title: 'Narendra Modi vs Rahul Gandhi',
        description: 'A community comparison featuring two figures in Indian politics.',
        introduction: 'Indian political figure',
      },
      hi: {
        politics: 'राजनीति',
        technology: 'प्रौद्योगिकी',
        title: 'नरेंद्र मोदी बनाम राहुल गांधी',
        description: 'भारतीय राजनीति की दो हस्तियों पर एक सामुदायिक तुलना।',
        introduction: 'भारतीय राजनीतिक हस्ती',
      },
    }

    for (const language of await tx.query.languages.findMany()) {
      if (language.code !== 'en' && language.code !== 'hi') continue
      const { code } = language
      const localized = localeData[code]
      await tx.insert(categoryTranslations).values([
        { categoryId: politics, languageId: language.id, name: localized.politics, slug: 'politics' },
        { categoryId: technology, languageId: language.id, name: localized.technology, slug: 'technology' },
      ]).onConflictDoNothing()
      await tx.insert(comparisonTranslations).values({
        comparisonId: launch,
        languageId: language.id,
        title: localized.title,
        slug: 'narendra-modi-vs-rahul-gandhi',
        description: localized.description,
      }).onConflictDoNothing()
      await tx.insert(contestantTranslations).values(candidates.map((candidate) => ({
        contestantId: candidate.id,
        languageId: language.id,
        name: candidate[code],
        introduction: localized.introduction,
        description: localized.introduction,
      }))).onConflictDoNothing()
    }

    await tx.insert(comparisonContestants).values(candidates.map(({ id }, displayOrder) => ({
      comparisonId: launch, contestantId: id, displayOrder,
    }))).onConflictDoNothing()
    await tx.insert(voteAggregates).values(candidates.map(({ id }) => ({
      comparisonId: launch, contestantId: id,
    }))).onConflictDoNothing()
  })
  console.log('Reference data and bootstrap administrator are ready')
} finally {
  await pool.end()
}
