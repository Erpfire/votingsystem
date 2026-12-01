import { z } from 'zod'
import { visitorVote, voteProfile, votingInfo } from '@voting/database'
import { sameOrigin } from '@/lib/request-origin'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase } from '@/lib/database'
import { makeCaptcha } from '@/lib/vote-captcha'
import { ensureVoterSession } from '@/lib/voter-session'

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const valid = z.object({ comparisonId: z.uuid() }).safeParse(await request.json().catch(() => null))
  if (!valid.success) return Response.json({ error: 'Choose a valid matchup.' }, { status: 400 })
  const { comparisonId } = valid.data
  const db = getDatabase()
  const [account, match] = await Promise.all([getCurrentAccount(), votingInfo(db, comparisonId)])
  if (!match) return Response.json({ error: 'Matchup not found.' }, { status: 404 })
  const visitorHash = await ensureVoterSession()
  const [profile, prior] = await Promise.all([
    account ? voteProfile(db, account.id) : undefined,
    visitorVote(db, comparisonId, { userId: account?.id, visitorHash }),
  ])
  return Response.json({
    signedIn: Boolean(account), defaultStateCode: profile?.defaultStateCode ?? null, prior,
    captcha: !account && !prior && match.votingPolicy === 'CAPTCHA_GUEST'
      ? makeCaptcha(comparisonId, visitorHash) : null,
  }, { headers: { 'Cache-Control': 'private, no-store' } })
}
