import { z } from 'zod'
import { batchDetails } from '@voting/database'
import { batchAdmin } from '@/lib/admin-batches'
import { getDatabase } from '@/lib/database'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await batchAdmin()) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const id = z.uuid().safeParse((await params).id)
  const row = id.success ? await batchDetails(getDatabase(), id.data) : null
  return row ? Response.json(row, { headers: { 'Cache-Control': 'private, no-store' } })
    : Response.json({ error: 'Batch not found.' }, { status: 404 })
}
