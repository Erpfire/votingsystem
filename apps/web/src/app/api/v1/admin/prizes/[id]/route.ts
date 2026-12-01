import { z } from 'zod'
import { setPrizePayout } from '@voting/database'
import { prizePayoutInput } from '@voting/validation'
import { batchAdmin } from '@/lib/admin-batches'
import { contentError } from '@/lib/admin-content'
import { getDatabase } from '@/lib/database'
import { sameOrigin } from '@/lib/request-origin'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await batchAdmin()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const id = z.uuid().safeParse((await params).id)
  const input = prizePayoutInput.safeParse(await request.json().catch(() => null))
  if (!id.success || !input.success) return Response.json({ error: 'Choose a valid payout status.' }, { status: 400 })
  try {
    const saved = await setPrizePayout(getDatabase(), id.data, account.id, input.data.payoutStatus, input.data.adminNotes)
    return saved ? Response.json(saved) : Response.json({ error: 'Prize not found.' }, { status: 404 })
  } catch (error) {
    return contentError(error)
  }
}
