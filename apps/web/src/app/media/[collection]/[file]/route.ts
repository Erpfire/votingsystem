import { imageCollections, imageObjectName, readImage } from '@/lib/media'

export async function GET(_request: Request, { params }: { params: Promise<{ collection: string; file: string }> }) {
  const { collection, file } = await params
  const known = imageCollections.find((value) => value === collection)
  if (!known || !imageObjectName.test(file)) return new Response(null, { status: 404 })
  try {
    const object = await readImage(known, file)
    return new Response(object.Body?.transformToWebStream(), {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    if (error instanceof Error && ['NotFound', 'NoSuchKey', 'NoSuchBucket'].includes(error.name)) {
      return new Response(null, { status: 404 })
    }
    console.error('Image storage unavailable')
    return new Response(null, { status: 503 })
  }
}
