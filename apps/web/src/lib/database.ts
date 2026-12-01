import { cache } from 'react'
import { createDatabase, defaultLocale } from '@voting/database'
import type { Locale } from '@voting/i18n'

let database: ReturnType<typeof createDatabase> | undefined

export function getDatabase() {
  database ??= createDatabase()
  return database.db
}

export const getDefaultLocale = cache(async (): Promise<Locale & { id: string }> =>
  defaultLocale(getDatabase()),
)
