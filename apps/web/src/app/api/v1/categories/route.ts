import { cachePublic } from '@/lib/public-cache'
import { publicCategories } from '@voting/database'
import { getDatabase } from '@/lib/database'
import { publicCatalogParams } from '@/lib/public-api'

export async function GET(request: Request) {
  const lookup = await publicCatalogParams(request)
  if (lookup.error) return lookup.error
  return Response.json(await cachePublic(['categories', ...lookup.language.langIds], () => publicCategories(getDatabase(), lookup.language.langIds)))
}
