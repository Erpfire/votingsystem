import { publicComparisons } from '@voting/database'
import { contentSlug } from '@voting/validation'
import { getDatabase } from '@/lib/database'
import { publicResults } from '@/lib/public-votes'
import { publicCatalogParams, publicMatchJson } from '@/lib/public-api'

export async function GET(request: Request, { params }: { params: Promise<{ identifier: string }> }) {
  const lookup = await publicCatalogParams(request)
  if (lookup.error) return lookup.error
  const slug = contentSlug.safeParse((await params).identifier)
  if (!slug.success) return Response.json({ error: 'Matchup not found.' }, { status: 404 })
  const [match] = await publicComparisons(getDatabase(), lookup.language.langIds, { slug: slug.data, limit: 1 })
  if (!match) return Response.json({ error: 'Matchup not found.' }, { status: 404 })
  const result = await publicResults(match.id)
  return Response.json({ ...publicMatchJson(match), stateBreakdown: result.states })
}
