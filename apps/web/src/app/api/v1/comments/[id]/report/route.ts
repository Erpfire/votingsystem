import { z } from 'zod'
import { limitGuestReport, reportComment } from '@voting/database'
import { commentReportInput } from '@voting/validation'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase } from '@/lib/database'
import { sameOrigin } from '@/lib/request-origin'
import { ensureVoterSession } from '@/lib/voter-session'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const id = z.uuid().safeParse((await params).id)
  const input = commentReportInput.safeParse(await request.json().catch(() => null))
  if (!id.success || !input.success) return Response.json({ error: 'Describe why you’re reporting this comment.' }, { status: 400 })
  const account = await getCurrentAccount()
  const db = getDatabase()
  const reporter = account ? 'user/' + account.id : 'browser/' + await ensureVoterSession()
  if (!await limitGuestReport(db, reporter)) return Response.json({ error: 'Try again later.' }, { status: 429 })
  const saved = await reportComment(db, id.data, reporter, input.data.reason, account?.id)
  return saved ? Response.json({ reported: true }) : Response.json({ error: 'Comment not found.' }, { status: 404 })
}
