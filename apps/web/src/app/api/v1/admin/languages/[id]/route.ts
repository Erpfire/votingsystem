import { z } from 'zod'
import { contentError, sameOrigin } from '@/lib/admin-content'
import { languageAdmin, updateLanguage } from '@/lib/admin-languages'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await languageAdmin()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) return Response.json({ error: 'Language not found.' }, { status: 404 })
  try {
    const language = await updateLanguage(account, await request.json(), id.data)
    return language ? Response.json(language) : Response.json({ error: 'Language not found.' }, { status: 404 })
  } catch (error) {
    return contentError(error)
  }
}
