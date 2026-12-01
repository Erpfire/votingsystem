import { cachePublic } from '@/lib/public-cache'
import { featuredComparison, publicCategories, publicComparisons } from '@voting/database'
import { HomeContent } from '@/components/public-content'
import { VotingDeskPoll } from '@/components/voting-desk-poll'
import { LanguageLinks } from '@/components/language-links'
import { getDatabase } from '@/lib/database'
import { alternatePaths, type DeskLocale } from '@/lib/localization'

export async function LocalizedHome({ locale, query }: { locale: DeskLocale; query?: string | string[] }) {
  const search = typeof query === 'string' ? query.trim().slice(0, 100) : undefined
  const db = getDatabase()
  const [featured, matches, categories, alternatives] = await Promise.all([
    featuredComparison(db, locale.langIds), publicComparisons(db, locale.langIds, { search }),
    cachePublic(['categories', ...locale.langIds], () => publicCategories(db, locale.langIds)), alternatePaths(locale),
  ])
  return <HomeContent featured={featured} matches={matches} categories={categories} locale={locale.code} search={search}
    pollBoard={featured && !search ? <VotingDeskPoll match={featured} locale={locale.code} /> : null}
    languageLinks={<LanguageLinks links={alternatives} locale={locale.code} />} />
}
