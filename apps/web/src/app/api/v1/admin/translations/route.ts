import { contentAdmin, contentError, sameOrigin } from '@/lib/admin-content'
import { updateTranslation } from '@/lib/admin-languages'

export async function PUT(request: Request) {
  const account = await contentAdmin()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  try {
    return Response.json({ id: await updateTranslation(account, await request.json()) })
  } catch (error) {
    return contentError(error)
  }
}
