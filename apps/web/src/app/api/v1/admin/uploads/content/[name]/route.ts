import { imageUploadInput } from '@voting/validation'
import { z } from 'zod'
import { contentAdmin, contentError, sameOrigin } from '@/lib/admin-content'
import { uploadImage } from '@/lib/media'

export async function PUT(request: Request, context: RouteContext<'/api/v1/admin/uploads/content/[name]'>) {
  if (process.env.S3_PROXY_UPLOADS !== 'true') return new Response(null, { status: 404 })
  const account = await contentAdmin()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const name = z.uuid().safeParse((await context.params).name)
  const image = imageUploadInput.safeParse({
    size: Number(request.headers.get('content-length')),
    contentType: request.headers.get('content-type'),
  })
  if (!name.success || !image.success) {
    return Response.json({ error: 'Choose a JPG, PNG, or WebP image up to 5 MB.' }, { status: 400 })
  }
  try {
    await uploadImage(request, name.data, account.id, image.data.contentType, image.data.size)
    return new Response(null, { status: 204 })
  } catch (error) {
    return contentError(error)
  }
}
