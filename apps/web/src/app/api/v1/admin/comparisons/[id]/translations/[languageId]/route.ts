import { contentAdmin, contentError, sameOrigin } from '@/lib/admin-content'
import { updateTranslation } from '@/lib/admin-languages'

export async function PUT(request: Request, { params }: { params: Promise<{ id: string; languageId: string }> }) {
  const account = await contentAdmin()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const { id, languageId } = await params
  try {
    return Response.json({ id: await updateTranslation(account, {
      address: { kind: 'comparisons', entityId: id, languageId }, fields: await request.json(),
    }) })
  } catch (error) {
    return contentError(error)
  }
}
