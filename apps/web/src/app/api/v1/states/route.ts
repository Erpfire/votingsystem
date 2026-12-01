import { cachePublic } from '@/lib/public-cache'
import { selectStates } from '@voting/database'
import { getDatabase } from '@/lib/database'

export async function GET() {
  return Response.json(await cachePublic(['states'], () => selectStates(getDatabase()), 300))
}
