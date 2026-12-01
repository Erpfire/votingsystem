import { publicComments, publicComparisons } from '@voting/database'
import { notFound } from 'next/navigation'
import { categoryPath, deskCopy, homePath, matchupPath } from '@voting/i18n'
import { MatchupDetail } from '@/components/public-content'
import { TrackView } from '@/components/track-view'
import { Discussion } from '@/components/discussion'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase } from '@/lib/database'
import { VotingDeskPoll } from '@/components/voting-desk-poll'
import { LanguageLinks } from '@/components/language-links'
import { absolutePath, alternatePaths, getLocale, matchupFor, pageMetadata } from '@/lib/localization'

type Props = { params: Promise<{ locale: string; categorySlug: string; comparisonSlug: string }>; searchParams: Promise<{ pick?: string | string[] }> }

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
  const [alternatives, related, query, comments, account] = await Promise.all([
    alternatePaths(locale, { comparisonId: match.id }),
    publicComparisons(getDatabase(), locale.langIds, { categoryId: match.category.id, limit: 5 }),
    props.searchParams, publicComments(getDatabase(), match.id), getCurrentAccount(),
  ])
  const friendPick = typeof query.pick === 'string' ? match.candidates.find(({ id }) => id === query.pick)?.id : undefined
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
    <TrackView comparisonId={match.id} locale={locale.code} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\\u003c') }} />
    <MatchupDetail match={match} locale={locale.code}
      pollBoard={<VotingDeskPoll match={match} locale={locale.code} details friendPick={friendPick} />}
      discussion={<Discussion comparisonId={match.id} initial={comments.map((comment) => ({ ...comment,
        createdAt: comment.createdAt.toISOString() }))} signedIn={Boolean(account)}
        candidates={match.candidates.map(({ id, name }) => ({ id, name }))} />}
      related={related.filter(({ id }) => id !== match.id)}
      languageLinks={<LanguageLinks links={alternatives} locale={locale.code} />} />
  </>
}
