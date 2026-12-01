import { getDatabase } from '@/lib/database'
import { defaultLocale } from '@voting/database'

export async function GET() {
  try {
    await defaultLocale(getDatabase())
    return Response.json({ status: 'ok', service: 'web' })
  } catch {
    return Response.json({ status: 'unavailable', service: 'web' }, { status: 503 })
  }
}
