import { notFound } from 'next/navigation'
import { publicComparisons } from '@voting/database'
import { MatchupDetail } from '@/components/public-content'
import { getDatabase, getDefaultLocale } from '@/lib/database'

export default async function Matchup({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const locale = await getDefaultLocale()
  const [match] = await publicComparisons(getDatabase(), locale.id, { slug })
  if (!match) notFound()
  return <MatchupDetail match={match} locale={locale.code} />
}
