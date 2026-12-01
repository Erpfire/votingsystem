import { z } from 'zod'
import { adminAnalytics } from '@voting/database'
import { batchAdmin } from '@/lib/admin-batches'
import { getDatabase } from '@/lib/database'

export async function GET(request: Request) {
  if (!await batchAdmin()) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const days = z.coerce.number().int().min(1).max(365).safeParse(new URL(request.url).searchParams.get('days') ?? 30)
  if (!days.success) return Response.json({ error: 'Choose 1 to 365 days.' }, { status: 400 })
  return Response.json(await adminAnalytics(getDatabase(), days.data), { headers: { 'Cache-Control': 'private, no-store' } })
}
