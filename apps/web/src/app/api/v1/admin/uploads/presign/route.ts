import { imageUploadInput } from '@voting/validation'
import { contentAdmin, contentError, sameOrigin } from '@/lib/admin-content'
import { presignImage } from '@/lib/media'

export async function POST(request: Request) {
  const account = await contentAdmin()
  if (!account || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  try {
    const image = imageUploadInput.safeParse(await request.json())
    if (!image.success) return Response.json({ error: 'Choose a JPG, PNG, or WebP image up to 5 MB.' }, { status: 400 })
    return Response.json(await presignImage(image.data.contentType, image.data.size, account.id))
  } catch (error) {
    return contentError(error)
  }
}
