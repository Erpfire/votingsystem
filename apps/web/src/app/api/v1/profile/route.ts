import { updateVoteProfile, voterDashboard } from '@voting/database'
import { profileUpdate } from '@voting/validation'
import { sameOrigin } from '@/lib/request-origin'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase, getDefaultLocale } from '@/lib/database'
import { votingError } from '@/lib/public-votes'

export async function GET() {
  const account = await getCurrentAccount()
  if (!account) return Response.json({ error: 'Sign in to see your profile.' }, { status: 401 })
  const locale = await getDefaultLocale()
  const profile = await voterDashboard(getDatabase(), account.id, locale.id, locale.code)
  return Response.json(profile, {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}

export async function PATCH(request: Request) {
  const account = await getCurrentAccount()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Sign in to update your profile.' }, { status: 401 })
  const input = profileUpdate.safeParse(await request.json().catch(() => null))
  if (!input.success) return Response.json({ error: 'Invalid profile preferences.' }, { status: 400 })
  try {
    const profile = await updateVoteProfile(getDatabase(), account.id, input.data)
    return profile ? Response.json(profile) : Response.json({ error: 'Account not found.' }, { status: 404 })
  } catch (error) {
    return votingError(error)
  }
}
