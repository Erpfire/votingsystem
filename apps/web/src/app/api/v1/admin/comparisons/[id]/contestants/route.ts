import { replaceComparisonContestants } from '@voting/database'
import { contestantSelection } from '@voting/validation'
import { z } from 'zod'
import { contentAdmin, contentError, sameOrigin } from '@/lib/admin-content'
import { getDatabase } from '@/lib/database'

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await contentAdmin()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) return Response.json({ error: 'Matchup not found.' }, { status: 404 })
  try {
    const selection = z.object({ contestantIds: contestantSelection }).safeParse(await request.json())
    if (!selection.success) return Response.json({ error: 'Select two or more distinct contestants.' }, { status: 400 })
    const changed = await replaceComparisonContestants(getDatabase(), id.data, selection.data.contestantIds, account.id)
    return changed ? Response.json({ id: id.data }) : Response.json({ error: 'Matchup not found.' }, { status: 404 })
  } catch (error) {
    return contentError(error)
  }
}
