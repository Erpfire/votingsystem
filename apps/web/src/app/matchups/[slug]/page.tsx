import { notFound, permanentRedirect } from 'next/navigation'
import { publicComparisons } from '@voting/database'
import { matchupPath } from '@voting/i18n'
import { getDatabase } from '@/lib/database'
import { getLocale } from '@/lib/localization'

export default async function Matchup({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const locale = (await getLocale())!
  const [match] = await publicComparisons(getDatabase(), locale.langIds, { slug, limit: 1 })
  if (!match) notFound()
  permanentRedirect(matchupPath(locale.code, match.category.slug, match.slug))
}
