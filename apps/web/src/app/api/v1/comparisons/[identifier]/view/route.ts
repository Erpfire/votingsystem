import { z } from 'zod'
import { trackComparisonView } from '@voting/database'
import { localeCode } from '@voting/validation'
import { getDatabase } from '@/lib/database'
import { sameOrigin } from '@/lib/request-origin'

export async function POST(request: Request, { params }: { params: Promise<{ identifier: string }> }) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 })
  const id = z.uuid().safeParse((await params).identifier)
  const locale = localeCode.safeParse(new URL(request.url).searchParams.get('locale'))
  if (!id.success || !locale.success) return new Response(null, { status: 400 })
  return new Response(null, { status: await trackComparisonView(getDatabase(), id.data, locale.data) ? 204 : 404 })
}
