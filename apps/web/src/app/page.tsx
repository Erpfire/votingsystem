import { featuredComparison, publicCategories, publicComparisons } from '@voting/database'
import { HomeContent } from '@/components/public-content'
import { getDatabase, getDefaultLocale } from '@/lib/database'

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams
  const search = typeof q === 'string' ? q.trim().slice(0, 100) : undefined
  const locale = await getDefaultLocale()
  const db = getDatabase()
  const [featured, matches, categories] = await Promise.all([
    featuredComparison(db, locale.id), publicComparisons(db, locale.id, { search }), publicCategories(db, locale.id),
  ])
  return <HomeContent featured={featured} matches={matches} categories={categories} locale={locale.code} search={search} />
}
