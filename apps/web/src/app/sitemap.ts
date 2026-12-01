import type { MetadataRoute } from 'next'
import { publicCategories, publicComparisons } from '@voting/database'
import { categoryPath, homePath, matchupPath } from '@voting/i18n'
import { getDatabase } from '@/lib/database'
import { absolutePath, localeDirectory } from '@/lib/localization'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = getDatabase()
  const languages = (await localeDirectory()).filter(({ isEnabled }) => isEnabled)
  const entries = await Promise.all(languages.map(async ({ code, id }) => {
    const categories = await publicCategories(db, id)
    const items = [{ url: absolutePath(homePath(code)) },
      ...categories.map(({ slug }) => ({ url: absolutePath(categoryPath(code, slug)) }))]
    const limit = 500
    for (let page = 1; ; page++) {
      const matches = await publicComparisons(db, id, { page, limit })
      items.push(...matches.map((match) => ({ url: absolutePath(matchupPath(code, match.category.slug, match.slug)) })))
      if (matches.length < limit) break
    }
    return items
  }))
  return entries.flat()
}
