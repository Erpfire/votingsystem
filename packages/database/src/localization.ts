import { asc, eq, sql } from 'drizzle-orm'
import type {
  CategoryTranslationInput, ComparisonTranslationInput, ContestantTranslationInput, LanguageInput,
} from '@voting/validation'
import type { Database } from './index'
import { ContentConflict } from './content'
import { adminAuditLogs, categoryTranslations, comparisonTranslations, contestantTranslations, languages } from './schema'

export const languageDirectory = (db: Database) => db.select().from(languages)
  .orderBy(asc(languages.sortOrder), asc(languages.code))

export type LanguageRecord = Awaited<ReturnType<typeof languageDirectory>>[number]

export function localeSelection(directory: LanguageRecord[], requested?: string) {
  const available = directory.filter(({ isEnabled }) => isEnabled)
  const main = available.find(({ isDefault }) => isDefault)
  if (!main) throw new Error('An enabled default language is required.')
  const fallback = available.find(({ isFallback }) => isFallback)
  const active = requested ? available.find(({ code }) => code === requested.toLowerCase()) : main
  if (!active) return null
  return { ...active, langIds: [...new Set([active.id, fallback?.id ?? main.id, main.id])], available }
}

export function saveLanguage(db: Database, data: LanguageInput, actorId: string, id?: string) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('voting-language-settings'))`)
    const old = id ? await tx.query.languages.findFirst({ where: eq(languages.id, id) }) : null
    if (id && !old) return null
    if (old && old.code !== data.code) throw new ContentConflict('The language code is part of public URLs and cannot be changed.')
    if ((old?.isDefault && !data.isDefault) || (old?.isFallback && !data.isFallback)) {
      throw new ContentConflict('Assign that role to a different enabled language first.')
    }
    if (data.isDefault) await tx.update(languages).set({ isDefault: false, updatedAt: new Date() }).where(eq(languages.isDefault, true))
    if (data.isFallback) await tx.update(languages).set({ isFallback: false, updatedAt: new Date() }).where(eq(languages.isFallback, true))
    const [row] = id ? await tx.update(languages).set({ ...data, updatedAt: new Date() }).where(eq(languages.id, id)).returning()
      : await tx.insert(languages).values(data).returning()
    await tx.insert(adminAuditLogs).values({ entityId: row.id, entityType: 'languages', adminId: actorId, action: id ? 'UPDATE' : 'CREATE' })
    return row
  })
}

type Edit = { entityId: string; languageId: string; actorId: string } & (
  { kind: 'categories'; input: CategoryTranslationInput } |
  { kind: 'comparisons'; input: ComparisonTranslationInput } |
  { kind: 'contestants'; input: ContestantTranslationInput }
)

export function saveTranslation(db: Database, edit: Edit) {
  return db.transaction(async (tx) => {
    const { entityId, languageId, actorId, kind } = edit
    if (kind === 'categories') {
      await tx.insert(categoryTranslations).values({ categoryId: entityId, languageId, ...edit.input })
        .onConflictDoUpdate({ target: [categoryTranslations.categoryId, categoryTranslations.languageId], set: edit.input })
    } else if (kind === 'comparisons') {
      const input = { ...edit.input, isManuallyEdited: true }
      await tx.insert(comparisonTranslations).values({ comparisonId: entityId, languageId, ...input })
        .onConflictDoUpdate({ target: [comparisonTranslations.comparisonId, comparisonTranslations.languageId], set: input })
    } else {
      const input = { ...edit.input, isManuallyEdited: true }
      await tx.insert(contestantTranslations).values({ contestantId: entityId, languageId, ...input })
        .onConflictDoUpdate({ target: [contestantTranslations.contestantId, contestantTranslations.languageId], set: input })
    }
    await tx.insert(adminAuditLogs).values({ entityId, entityType: kind, adminId: actorId, action: 'TRANSLATE' })
    return entityId
  })
}
