import { z } from 'zod'
import { controlVoteBatch } from '@voting/database'
import { accelerateInput, batchAction } from '@voting/validation'
import { batchAdmin, batchError, enqueueBatch } from '@/lib/admin-batches'
import { getDatabase } from '@/lib/database'
import { sameOrigin } from '@/lib/request-origin'

const route = z.object({ id: z.uuid(), action: batchAction })

export async function POST(request: Request, { params }: { params: Promise<{ id: string; action: string }> }) {
  const account = await batchAdmin()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const address = route.safeParse(await params)
  if (!address.success) return Response.json({ error: 'Batch action not found.' }, { status: 404 })
  const { id, action } = address.data
  let endAt: Date | undefined
  if (action === 'accelerate') {
    const input = accelerateInput.safeParse(await request.json().catch(() => null))
    if (!input.success) return Response.json({ error: 'Enter an earlier UTC end time.' }, { status: 400 })
    endAt = input.data.endAt
  }
  try {
    const batch = await controlVoteBatch(getDatabase(), { id, actorId: account.id, action, endAt })
    if (!batch) return Response.json({ error: 'Batch not found.' }, { status: 404 })
    const queued = batch.status !== 'ACTIVE' || await enqueueBatch(id)
    return Response.json({ batch, queued })
  } catch (error) {
    return batchError(error)
  }
}
