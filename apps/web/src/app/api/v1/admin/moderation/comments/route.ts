import { z } from 'zod'
import { moderationQueue } from '@voting/database'
import { getDatabase } from '@/lib/database'
import { moderator } from '@/lib/moderation'

export async function GET(request: Request) {
  if (!await moderator()) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const filter = z.enum(['pending', 'recent', 'reported']).safeParse(new URL(request.url).searchParams.get('filter') ?? 'pending')
  if (!filter.success) return Response.json({ error: 'Unknown moderation filter.' }, { status: 400 })
  return Response.json(await moderationQueue(getDatabase(), filter.data), { headers: { 'Cache-Control': 'private, no-store' } })
}
