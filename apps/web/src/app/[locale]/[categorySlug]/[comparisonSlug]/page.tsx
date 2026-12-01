import { notFound } from 'next/navigation'
import { categoryPath, deskCopy, homePath, matchupPath } from '@voting/i18n'
import { MatchupDetail } from '@/components/public-content'
import { LanguageLinks } from '@/components/language-links'
import { absolutePath, alternatePaths, getLocale, matchupFor, pageMetadata } from '@/lib/localization'

type Props = { params: Promise<{ locale: string; categorySlug: string; comparisonSlug: string }> }

async function info({ params }: Props) {
  const { locale: code, categorySlug, comparisonSlug } = await params
  const locale = await getLocale(code)
  if (!locale) notFound()
  const match = await matchupFor(locale, categorySlug, comparisonSlug)
  if (!match) notFound()
  return { locale, match }
}

export async function generateMetadata(props: Props) {
  const { locale, match } = await info(props)
  return pageMetadata({ title: match.seoTitle || match.title, description: match.seoDescription || match.description,
    path: matchupPath(locale.code, match.category.slug, match.slug), indexed: match.languageId === locale.id,
    alternates: await alternatePaths(locale, { comparisonId: match.id }) })
}

export default async function Matchup(props: Props) {
  const { locale, match } = await info(props)
  const copy = deskCopy(locale.code)
  const alternatives = await alternatePaths(locale, { comparisonId: match.id })
  const entries = [
    { name: copy.matchups, item: homePath(locale.code) },
    { name: match.category.name, item: categoryPath(locale.code, match.category.slug) },
    { name: match.title, item: matchupPath(locale.code, match.category.slug, match.slug) },
  ]
  const structured = { '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: entries.map(({ name, item }, index) => ({
      '@type': 'ListItem', position: index + 1, name, item: absolutePath(item),
    })),
  }
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\\u003c') }} />
    <MatchupDetail match={match} locale={locale.code}
      languageLinks={<LanguageLinks links={alternatives} locale={locale.code} />} />
  </>
}
