import { and, eq, sql } from 'drizzle-orm'
import { seedEnv } from '@voting/validation'
import {
  createDatabase, hashPassword, users, indianStates, languages, categories, categoryTranslations,
  contestants, contestantTranslations, comparisons, comparisonTranslations, comparisonContestants,
  voteAggregates, findAccountByEmail,
} from './index'
import { indianStateData, initialLanguages } from './reference-data'
import { seedSampleMatchups } from './seed-matchups'

const { BOOTSTRAP_ADMIN_EMAIL: email, BOOTSTRAP_ADMIN_PASSWORD: password, BOOTSTRAP_ADMIN_NAME: name } =
  seedEnv.parse(process.env)
const { db, pool } = createDatabase()

const politics = 'c141a52b-c673-426b-a539-c12c42541eaf'
const technology = '5f2bb1bd-038a-416f-b73a-0031af6e6ae1'
const civic = '9aedb7ff-ff89-4f16-94c7-eef81dd1c1f5'
const launch = '9654d7ed-8cb7-446d-b43b-d6d17dc989cb'

const candidates = [
  {
    id: 'a7c6b673-c47d-4b44-9b34-fa5d5295b667',
    imageUrl: '/candidates/narendra-modi.svg',
    accentColor: '#c87b31',
    en: 'Narendra Modi',
    hi: 'नरेंद्र मोदी',
    terms: 3,
    role: { en: 'Prime Minister of India from June 2014.', hi: 'जून 2014 से भारत के प्रधानमंत्री।' },
    profile: { en: 'Elected to the Lok Sabha in 2014, 2019, and 2024. Represents Varanasi in the 18th Lok Sabha.',
      hi: '2014, 2019 और 2024 में लोकसभा के लिए निर्वाचित। 18वीं लोकसभा में वाराणसी का प्रतिनिधित्व करते हैं।' },
  },
  {
    id: 'c7204e61-6f5a-45e2-8a2c-a99c668501e0',
    imageUrl: '/candidates/rahul-gandhi.svg',
    accentColor: '#489a82',
    en: 'Rahul Gandhi',
    hi: 'राहुल गांधी',
    terms: 5,
    role: { en: 'Leader of the Opposition in the 18th Lok Sabha.', hi: '18वीं लोकसभा में विपक्ष के नेता।' },
    profile: { en: 'First elected to the Lok Sabha in 2004. Represents Rae Bareli in the 18th Lok Sabha.',
      hi: 'पहली बार 2004 में लोकसभा के लिए निर्वाचित। 18वीं लोकसभा में रायबरेली का प्रतिनिधित्व करते हैं।' },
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
      { id: civic, status: 'PUBLISHED', sortOrder: 2 },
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

    const localeData = {
      en: {
        politics: 'Politics',
        technology: 'Technology',
        civic: 'Civic life',
        title: 'Narendra Modi vs Rahul Gandhi',
        description: 'A community comparison featuring two figures in Indian politics.',
        introduction: 'Indian political figure',
      },
      hi: {
        politics: 'राजनीति',
        technology: 'प्रौद्योगिकी',
        civic: 'नागरिक जीवन',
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
        { categoryId: civic, languageId: language.id, name: localized.civic, slug: 'civic-life' },
      ]).onConflictDoNothing()
      await tx.insert(comparisonTranslations).values({
        comparisonId: launch,
        languageId: language.id,
        title: localized.title,
        slug: 'narendra-modi-vs-rahul-gandhi',
        description: localized.description,
      }).onConflictDoNothing()
      for (const candidate of candidates) {
        const translation = { name: candidate[code], introduction: candidate.role[code], description: candidate.profile[code] }
        await tx.insert(contestantTranslations).values({
          contestantId: candidate.id, languageId: language.id, ...translation,
        }).onConflictDoUpdate({
          target: [contestantTranslations.contestantId, contestantTranslations.languageId],
          set: { introduction: translation.introduction, description: translation.description },
          setWhere: and(eq(contestantTranslations.introduction, localized.introduction),
            eq(contestantTranslations.description, localized.introduction)),
        })
      }
    }

    await tx.insert(comparisonContestants).values(candidates.map(({ id }, displayOrder) => ({
      comparisonId: launch, contestantId: id, displayOrder,
    }))).onConflictDoNothing()
    await tx.insert(voteAggregates).values(candidates.map(({ id }) => ({
      comparisonId: launch, contestantId: id,
    }))).onConflictDoNothing()
    await seedSampleMatchups(tx, { civic, technology }, admin.id)
  })
  console.log('Reference data and bootstrap administrator are ready')
} finally {
  await pool.end()
}
