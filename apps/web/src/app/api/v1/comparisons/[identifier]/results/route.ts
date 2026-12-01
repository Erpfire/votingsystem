import { z } from 'zod'
import { votingInfo, VotingError } from '@voting/database'
import { getDatabase } from '@/lib/database'
import { publicResults, votingError } from '@/lib/public-votes'

export async function GET(_request: Request, { params }: { params: Promise<{ identifier: string }> }) {
  const id = z.uuid().safeParse((await params).identifier)
  if (!id.success || !await votingInfo(getDatabase(), id.data)) return votingError(new VotingError('NOT_FOUND'))
  return Response.json(await publicResults(id.data), { headers: { 'Cache-Control': 'no-store' } })
}
