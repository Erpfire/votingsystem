import Link from 'next/link'
import { notFound } from 'next/navigation'
import { listSuggestions, publicCategories, publicComparisons, publicRoster } from '@voting/database'
import { builderCopy, homePath, matchupPath } from '@voting/i18n'
import { LanguageLinks } from '@/components/language-links'
import { MatchupBuilder } from '@/components/matchup-builder'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase } from '@/lib/database'
import { alternatePaths, getLocale, pageMetadata } from '@/lib/localization'

type Props = { params: Promise<{ locale: string }> }

async function info({ params }: Props) {
  const locale = await getLocale((await params).locale)
  if (!locale) notFound()
  const links = (await alternatePaths(locale)).map((link) => ({ ...link, href: link.href + '/build' }))
  return { locale, links, copy: builderCopy(locale.code) }
}

export async function generateMetadata(props: Props) {
  const { locale, links, copy } = await info(props)
  return pageMetadata({ title: copy.title, description: copy.intro, path: homePath(locale.code) + '/build', alternates: links })
}

export default async function Build(props: Props) {
  const { locale, links, copy } = await info(props)
  const account = await getCurrentAccount()
  const db = getDatabase()
  const [roster, categories, proposals] = await Promise.all([
    publicRoster(db, locale.langIds), publicCategories(db, locale.langIds),
    account ? listSuggestions(db, account.id) : [],
  ])
  const suggestions = await Promise.all(proposals.map(async (row) => {
    const [match] = row.comparisonId ? await publicComparisons(db, locale.langIds, { id: row.comparisonId, limit: 1 }) : []
    return { ...row, href: match && matchupPath(locale.code, match.category.slug, match.slug) }
  }))
  const name = (id: string) => roster.find((entry) => entry.id === id)?.name ?? copy.unavailable
  return <section className="match-builder">
    <LanguageLinks links={links} locale={locale.code} />
    <header className="match-head"><h1>{copy.title}</h1><p>{copy.intro}</p></header>
    <MatchupBuilder roster={roster} categories={categories} locale={locale.code} signedIn={Boolean(account)} copy={copy} />
    {suggestions.length > 0 && <section className="context-card" aria-labelledby="your-suggestions">
      <h2 id="your-suggestions">{copy.yours}</h2>
      <ul className="suggestion-list">{suggestions.map((row) => {
        const title = name(row.firstId) + ' vs ' + name(row.secondId)
        return <li key={row.id}>{row.href ? <Link href={row.href}>{title}</Link> : <strong>{title}</strong>}
          <span>{copy.statuses[row.status]}</span></li>
      })}</ul>
    </section>}
  </section>
}
