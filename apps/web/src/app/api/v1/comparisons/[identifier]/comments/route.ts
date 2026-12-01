import { z } from 'zod'
import { createComment, publicComments, votingInfo } from '@voting/database'
import { newComment } from '@voting/validation'
import { contentError } from '@/lib/admin-content'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase } from '@/lib/database'
import { sameOrigin } from '@/lib/request-origin'

type Address = { params: Promise<{ identifier: string }> }

export async function GET(_request: Request, address: Address) {
  const id = z.uuid().safeParse((await address.params).identifier)
  const db = getDatabase()
  if (!id.success || !await votingInfo(db, id.data)) return Response.json({ error: 'Matchup not found.' }, { status: 404 })
  return Response.json(await publicComments(db, id.data))
}
export async function POST(request: Request, address: Address) {
  const account = await getCurrentAccount()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Sign in to post a comment.' }, { status: 401 })
  const id = z.uuid().safeParse((await address.params).identifier)
  const input = newComment.safeParse(await request.json().catch(() => null))
  if (!id.success || !input.success) return Response.json({ error: 'Enter a comment of 3 to 2,000 characters.' }, { status: 400 })
  try {
    const created = await createComment(getDatabase(), id.data, account.id, input.data)
    return created ? Response.json(created, { status: 201 }) : Response.json({ error: 'Matchup not found.' }, { status: 404 })
  } catch (error) {
    return contentError(error)
  }
}
