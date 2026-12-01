import { reviewSuggestion } from '@voting/database'
import { reviewSuggestionInput } from '@voting/validation'
import { z } from 'zod'
import { batchAdmin } from '@/lib/admin-batches'
import { contentError, sameOrigin } from '@/lib/admin-content'
import { scheduleMatchupClose } from '@/lib/close-schedule'
import { getDatabase } from '@/lib/database'
import { getLocale } from '@/lib/localization'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await batchAdmin()
  if (!admin || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) return Response.json({ error: 'Suggestion not found.' }, { status: 404 })
  try {
    const input = reviewSuggestionInput.safeParse(await request.json())
    if (!input.success) return Response.json({ error: 'Choose approve or reject.' }, { status: 400 })
    const locale = (await getLocale())!
    const reviewed = await reviewSuggestion(getDatabase(), id.data, input.data.action, {
      adminId: admin.id, languageId: locale.id, languageIds: locale.langIds,
    })
    if (!reviewed) return Response.json({ error: 'Suggestion not found.' }, { status: 404 })
    if (reviewed.comparisonId && reviewed.votingEndsAt) await scheduleMatchupClose(reviewed.comparisonId, reviewed.votingEndsAt)
    return Response.json(reviewed)
  } catch (error) {
    return contentError(error)
  }
}
