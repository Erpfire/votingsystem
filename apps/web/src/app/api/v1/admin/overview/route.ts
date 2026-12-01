import { adminOverview } from '@voting/database'
import { batchAdmin } from '@/lib/admin-batches'
import { getDatabase } from '@/lib/database'

export async function GET() {
  if (!await batchAdmin()) return Response.json({ error: 'Access denied.' }, { status: 403 })
  return Response.json(await adminOverview(getDatabase()), { headers: { 'Cache-Control': 'private, no-store' } })
}
