import { publicComparisons } from '@voting/database'
import { getDatabase } from '@/lib/database'
import { publicCatalogParams, publicMatchJson } from '@/lib/public-api'

export async function GET(request: Request) {
  const lookup = await publicCatalogParams(request)
  if (lookup.error) return lookup.error
  const matches = await publicComparisons(getDatabase(), lookup.language.langIds, lookup.filter)
  return Response.json(matches.map(publicMatchJson))
}
