import { z } from 'zod'
import { castVote, VotingError, voteReplay, votingInfo } from '@voting/database'
import { voteRequest } from '@voting/validation'
import { sameOrigin } from '@/lib/request-origin'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase } from '@/lib/database'
import { votingError } from '@/lib/public-votes'
import { verifyCaptcha } from '@/lib/vote-captcha'
import { voterHash } from '@/lib/voter-session'

export async function POST(request: Request, { params }: { params: Promise<{ identifier: string }> }) {
  if (!sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const comparison = z.uuid().safeParse((await params).identifier)
  if (!comparison.success) return votingError(new VotingError('NOT_FOUND'))
  const payload = voteRequest.safeParse(await request.json().catch(() => null))
  if (!payload.success) return Response.json({ error: 'Provide a contestant, valid state code, and request identifier.' }, { status: 400 })
  const { captchaToken, ...data } = payload.data
  try {
    const db = getDatabase()
    const comparisonId = comparison.data
    const [account, visitorHash, match] = await Promise.all([getCurrentAccount(), voterHash(), votingInfo(db, comparisonId)])
    if (!match) throw new VotingError('NOT_FOUND')
    if (!account && !visitorHash) throw new VotingError('SESSION_REQUIRED')
    const input = { ...data, comparisonId, visitorHash, userId: account?.id }
    const needsCaptcha = !account && visitorHash && match.votingPolicy === 'CAPTCHA_GUEST'
    const replay = needsCaptcha && await voteReplay(db, input)
    const captchaPassed = Boolean(needsCaptcha && !replay &&
      await verifyCaptcha(captchaToken, comparisonId, visitorHash, input.idempotencyKey))
    const result = await castVote(db, { ...input, captchaPassed })
    return Response.json(result.results, { status: result.created ? 201 : 200,
      headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return votingError(error)
  }
}
