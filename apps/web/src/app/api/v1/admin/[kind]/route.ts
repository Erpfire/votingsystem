import { contentAdmin, contentError, kindInput, loadAdminContent, persistContent, sameOrigin } from '@/lib/admin-content'

export async function GET(_request: Request, { params }: { params: Promise<{ kind: string }> }) {
  if (!await contentAdmin()) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const kind = kindInput.safeParse((await params).kind)
  if (!kind.success) return Response.json({ error: 'Unknown content type.' }, { status: 404 })
  return Response.json((await loadAdminContent())[kind.data])
}

export async function POST(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const account = await contentAdmin()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const kind = kindInput.safeParse((await params).kind)
  if (!kind.success) return Response.json({ error: 'Unknown content type.' }, { status: 404 })
  try {
    return Response.json({ id: await persistContent(kind.data, await request.json(), account.id) }, { status: 201 })
  } catch (error) {
    return contentError(error)
  }
}
