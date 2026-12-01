import { z } from 'zod'
import { prizePayouts } from '@voting/database'
import { batchAdmin } from '@/lib/admin-batches'
import { getDatabase } from '@/lib/database'

export async function GET(request: Request) {
  if (!await batchAdmin()) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const id = new URL(request.url).searchParams.get('comparisonId')
  const status = new URL(request.url).searchParams.get('status')
  if (id && !z.uuid().safeParse(id).success || status && !z.enum(['UNCLAIMED', 'CONTACTED', 'PAID', 'FORFEITED']).safeParse(status).success) {
    return Response.json({ error: 'Invalid payout filters.' }, { status: 400 })
  }
  const all = await prizePayouts(getDatabase(), id ?? undefined)
  return Response.json(status ? all.filter((row) => row.payoutStatus === status) : all,
    { headers: { 'Cache-Control': 'private, no-store' } })
}
