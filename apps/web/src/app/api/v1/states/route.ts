import { selectStates } from '@voting/database'
import { getDatabase } from '@/lib/database'

export async function GET() {
  return Response.json(await selectStates(getDatabase()))
}
