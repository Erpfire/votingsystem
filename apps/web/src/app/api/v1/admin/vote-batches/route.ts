import { batchList, createVoteBatch } from '@voting/database'
import { ScheduleError } from '@voting/shared'
import { batchInput } from '@voting/validation'
import { batchAdmin, batchError, enqueueBatch } from '@/lib/admin-batches'
import { getDatabase } from '@/lib/database'
import { sameOrigin } from '@/lib/request-origin'

export async function GET() {
  if (!await batchAdmin()) return Response.json({ error: 'Access denied.' }, { status: 403 })
  return Response.json(await batchList(getDatabase()), { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request) {
  const account = await batchAdmin()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const input = batchInput.safeParse(await request.json().catch(() => null))
  if (!input.success) return Response.json({ error: input.error.issues[0].message }, { status: 400 })
  try {
    const { batch, events, created } = await createVoteBatch(getDatabase(), input.data, account.id)
    const queued = await enqueueBatch(batch.id)
    return Response.json({ batch, events, queued }, { status: created ? 201 : 200 })
  } catch (error) {
    if (error instanceof ScheduleError) return Response.json({ error: error.message }, { status: 400 })
    return batchError(error)
  }
}
