import { contentError, sameOrigin } from '@/lib/admin-content'
import { languageAdmin, updateLanguage } from '@/lib/admin-languages'
import { localeDirectory } from '@/lib/localization'

export async function GET() {
  if (!await languageAdmin()) return Response.json({ error: 'Access denied.' }, { status: 403 })
  return Response.json(await localeDirectory())
}

export async function POST(request: Request) {
  const account = await languageAdmin()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  try {
    return Response.json(await updateLanguage(account, await request.json()), { status: 201 })
  } catch (error) {
    return contentError(error)
  }
}
