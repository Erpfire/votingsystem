import { randomUUID } from 'node:crypto'
import {
  CreateBucketCommand, DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, HeadObjectCommand, PutObjectCommand, S3Client,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import sharp from 'sharp'
import { ContentConflict } from '@voting/database'

const maxSize = 5 * 1024 * 1024
export const imageCollections = ['contestants', 'categories'] as const
type ImageCollection = (typeof imageCollections)[number]
export const imageObjectName = /^[a-f0-9-]{36}\.webp$/
let storage: { client: S3Client; bucket: string; autoCreate: boolean } | undefined
let ready: Promise<void> | undefined

function getStorage() {
  if (storage) return storage
  const local = !process.env.S3_ENDPOINT && Boolean(process.env.MINIO_ROOT_PASSWORD)
  const endpoint = process.env.S3_ENDPOINT || (local ? 'http://127.0.0.1:59000' : undefined)
  const accessKeyId = process.env.S3_ACCESS_KEY_ID || (local ? process.env.MINIO_ROOT_USER : undefined)
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || (local ? process.env.MINIO_ROOT_PASSWORD : undefined)
  const client = new S3Client({
    endpoint, region: process.env.S3_REGION || 'us-east-1', forcePathStyle: Boolean(endpoint),
    credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
    requestChecksumCalculation: 'WHEN_REQUIRED',
  })
  storage = { client, bucket: process.env.S3_BUCKET || 'voting-desk-media', autoCreate: local || process.env.S3_CREATE_BUCKET === 'true' }
  return storage
}

async function ensureBucket() {
  const { client, bucket, autoCreate } = getStorage()
  if (!autoCreate) return
  ready ??= (async () => {
    try {
      await client.send(new HeadBucketCommand({ Bucket: bucket }))
    } catch (error) {
      if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 404) throw error
      try {
        await client.send(new CreateBucketCommand({ Bucket: bucket }))
      } catch (creation) {
        if (!(creation instanceof Error) || creation.name !== 'BucketAlreadyOwnedByYou') throw creation
      }
    }
  })().catch((error) => {
    ready = undefined
    throw error
  })
  await ready
}

export async function presignImage(contentType: string, size: number, actorId: string) {
  await ensureBucket()
  const { client, bucket } = getStorage()
  const name = randomUUID()
  const key = 'incoming/' + actorId + '/' + name
  if (process.env.S3_PROXY_UPLOADS === 'true') {
    return { key, url: '/api/v1/admin/uploads/content/' + name, contentType }
  }
  const url = await getSignedUrl(client, new PutObjectCommand({
    Bucket: bucket, Key: key, ContentType: contentType, ContentLength: size,
  }), { expiresIn: 300, signableHeaders: new Set(['content-type', 'content-length']) })
  return { key, url, contentType }
}

export async function uploadImage(request: Request, name: string, actorId: string, contentType: string, size: number) {
  const image = request.body?.getReader()
  if (!image) throw new ContentConflict('Choose a JPG, PNG, or WebP image up to 5 MB.')
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const chunk = await image.read()
      if (chunk.done) break
      total += chunk.value.byteLength
      if (total > size || total > maxSize) {
        await image.cancel()
        throw new ContentConflict('The upload exceeds the declared file size.')
      }
      chunks.push(chunk.value)
    }
  } finally {
    image.releaseLock()
  }
  if (total !== size) throw new ContentConflict('The uploaded image is incomplete.')
  await ensureBucket()
  const { client, bucket } = getStorage()
  await client.send(new PutObjectCommand({
    Bucket: bucket, Key: 'incoming/' + actorId + '/' + name, Body: Buffer.concat(chunks), ContentType: contentType,
  }))
}

export async function finalizeImage(key: string, actorId: string, collection: ImageCollection) {
  if (!key.startsWith('incoming/' + actorId + '/')) throw new ContentConflict('Choose a new image to upload.')
  const { client, bucket } = getStorage()
  const publicKey = key.replace('incoming/' + actorId + '/', collection + '/') + '.webp'
  try {
    const image = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
    if (!image.Body || !image.ContentLength || image.ContentLength > maxSize) {
      await image.Body?.transformToWebStream().cancel()
      throw new ContentConflict('Upload a JPG, PNG, or WebP image up to 5 MB.')
    }
    const raw = await image.Body.transformToByteArray()
    let encoded: Buffer
    try {
      const photo = sharp(raw, { limitInputPixels: 20_000_000, failOn: 'error' })
      const info = await photo.metadata()
      if (!info.format || !['jpeg', 'png', 'webp'].includes(info.format) || (info.pages ?? 1) > 1) throw new Error()
      encoded = await photo.rotate().resize(900, 900, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer()
    } catch {
      throw new ContentConflict('Choose a readable JPG, PNG, or WebP image.')
    }
    await client.send(new PutObjectCommand({
      Bucket: bucket, Key: publicKey, Body: encoded, ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable',
    }))
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
  } catch (error) {
    if (!(error instanceof Error) || error.name !== 'NoSuchKey') throw error
    try {
      await client.send(new HeadObjectCommand({ Bucket: bucket, Key: publicKey }))
    } catch (readError) {
      if (!(readError instanceof Error) || !['NoSuchKey', 'NotFound'].includes(readError.name)) throw readError
      throw new ContentConflict('The uploaded image was not found. Upload it again.')
    }
  }
  return publicKey
}

export function readImage(collection: ImageCollection, key: string) {
  const { client, bucket } = getStorage()
  return client.send(new GetObjectCommand({ Bucket: bucket, Key: collection + '/' + key }))
}
