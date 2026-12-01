import { hasPushSubscription, removePushSubscription, savePushSubscription } from '@voting/database'
import { pushSubscriptionInput } from '@voting/validation'
import { browserReminderKey } from '@/lib/browser-reminders'
import { getDatabase } from '@/lib/database'
import { getLocale } from '@/lib/localization'
import { sameOrigin } from '@/lib/request-origin'
import { ensureVoterSession, voterHash } from '@/lib/voter-session'

export async function GET() {
  const key = browserReminderKey()
  const hash = await voterHash()
  return Response.json({ key, active: Boolean(hash && key && await hasPushSubscription(getDatabase(), hash)) },
    { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 })
  if (!browserReminderKey()) return new Response(null, { status: 503 })
  const parsed = pushSubscriptionInput.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !await getLocale(parsed.data.locale)) return new Response(null, { status: 400 })
  await savePushSubscription(getDatabase(), await ensureVoterSession(), parsed.data)
  return new Response(null, { status: 204 })
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 })
  const hash = await voterHash()
  if (hash) await removePushSubscription(getDatabase(), hash)
  return new Response(null, { status: 204 })
}
