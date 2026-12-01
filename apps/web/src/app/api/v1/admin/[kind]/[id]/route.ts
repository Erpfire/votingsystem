import { z } from 'zod'
import { contentAdmin, contentError, kindInput, persistContent, removeContent, sameOrigin } from '@/lib/admin-content'

const address = z.object({ kind: kindInput, id: z.uuid() })
type Context = { params: Promise<{ kind: string; id: string }> }

async function write(request: Request, context: Context, archive: boolean) {
  const account = await contentAdmin()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const route = address.safeParse(await context.params)
  if (!route.success) return Response.json({ error: 'Content not found.' }, { status: 404 })
  const { kind, id } = route.data
  try {
    const saved = archive ? await removeContent(kind, id, account.id)
      : await persistContent(kind, await request.json(), account.id, id)
    return saved ? Response.json({ id }) : Response.json({ error: 'Content not found.' }, { status: 404 })
  } catch (error) {
    return contentError(error)
  }
}

export const PATCH = (request: Request, context: Context) => write(request, context, false)
export const DELETE = (request: Request, context: Context) => write(request, context, true)
