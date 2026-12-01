import { z } from 'zod'
import { moderateComment } from '@voting/database'
import { moderationAction } from '@voting/validation'
import { contentError } from '@/lib/admin-content'
import { getDatabase } from '@/lib/database'
import { moderator } from '@/lib/moderation'
import { sameOrigin } from '@/lib/request-origin'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await moderator()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const id = z.uuid().safeParse((await params).id)
  const input = moderationAction.safeParse(await request.json().catch(() => null))
  if (!id.success || !input.success) return Response.json({ error: 'Choose a valid moderation action.' }, { status: 400 })
  try {
    const saved = await moderateComment(getDatabase(), id.data, account.id, input.data)
    return saved ? Response.json(saved) : Response.json({ error: 'Comment not found.' }, { status: 404 })
  } catch (error) {
    return contentError(error)
  }
}
