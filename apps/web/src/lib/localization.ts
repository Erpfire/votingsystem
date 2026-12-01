import { cache } from 'react'
import { headers } from 'next/headers'
import type { Metadata } from 'next'
import { languageDirectory, localeSelection, publicCategories, publicComparisons } from '@voting/database'
import { categoryPath, homePath, matchupPath } from '@voting/i18n'
import { getDatabase } from './database'

export const localeDirectory = cache(() => languageDirectory(getDatabase()))
export const getLocale = cache(async (code?: string) => localeSelection(await localeDirectory(), code))
export type DeskLocale = NonNullable<Awaited<ReturnType<typeof getLocale>>>
export type Alternate = { code: string; name: string; href: string; indexed: boolean; isDefault: boolean }

export const currentLocale = cache(async () => {
  const requested = (await headers()).get('x-voting-locale') ?? undefined
  return (await getLocale(requested) ?? await getLocale())!
})

export const categoryFor = cache(async (locale: DeskLocale, slug: string) =>
  (await publicCategories(getDatabase(), locale.langIds)).find((record) => record.slug === slug),
)

export const matchupFor = cache(async (locale: DeskLocale, category: string, slug: string) =>
  (await publicComparisons(getDatabase(), locale.langIds, { category, slug, limit: 1 }))[0],
)

export async function alternatePaths(locale: DeskLocale, subject?: { comparisonId?: string; categoryId?: string }) {
  const directory = await localeDirectory()
  const db = getDatabase()
  const links = await Promise.all(locale.available.map(async (item): Promise<Alternate | null> => {
    const candidate = localeSelection(directory, item.code)!
    const base = { code: item.code, name: item.nativeName, isDefault: item.isDefault }
    if (subject?.comparisonId) {
      const [match] = await publicComparisons(db, candidate.langIds, { id: subject.comparisonId, limit: 1 })
      return match ? { ...base, href: matchupPath(item.code, match.category.slug, match.slug),
        indexed: match.languageId === item.id } : null
    }
    if (subject?.categoryId) {
      const category = (await publicCategories(db, candidate.langIds)).find(({ id }) => id === subject.categoryId)
      return category ? { ...base, href: categoryPath(item.code, category.slug), indexed: category.languageId === item.id } : null
    }
    return { ...base, href: homePath(item.code), indexed: true }
  }))
  return links.filter((item) => item !== null)
}

export function pageMetadata(input: {
  title: string; description?: string | null; path: string; alternates: Alternate[]; indexed?: boolean;
}): Metadata {
  const languages = Object.fromEntries(input.alternates.filter(({ indexed }) => indexed)
    .map(({ code, href }) => [code, href]))
  const defaultLink = input.alternates.find(({ isDefault, indexed }) => isDefault && indexed)
  if (defaultLink) languages['x-default'] = defaultLink.href
  const canonical = input.indexed === false && defaultLink ? defaultLink.href : input.path
  const description = input.description ?? undefined
  return {
    title: input.title, description, alternates: { canonical, languages },
    ...(input.indexed === false && { robots: { index: false, follow: true } }),
    openGraph: { title: input.title, description, url: canonical, type: 'website',
      images: ['/editorial/india-election-desk.webp'] },
    twitter: { card: 'summary_large_image', title: input.title, description,
      images: ['/editorial/india-election-desk.webp'] },
  }
}

export const absolutePath = (path: string) => new URL(path, process.env.AUTH_URL || 'http://localhost:3000').toString()
