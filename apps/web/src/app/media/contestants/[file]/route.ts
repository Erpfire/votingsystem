import { imageObjectName, readImage } from '@/lib/media'

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  if (!imageObjectName.test(file)) return new Response(null, { status: 404 })
  try {
    const object = await readImage(file)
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
