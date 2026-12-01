import { createHash } from 'node:crypto'
import Redis from 'ioredis'
import { redisConnection } from '@voting/shared'
import { redisUrl } from '@voting/validation'

let client: Redis | undefined
const generation = 'voting-desk:catalog-generation'

function cacheClient() {
  if (client) return client
  const address = redisUrl.safeParse(process.env.REDIS_URL)
  if (!address.success) return undefined
  client = new Redis({ ...redisConnection(address.data), lazyConnect: true, enableOfflineQueue: false,
    maxRetriesPerRequest: 0, commandTimeout: 200, connectTimeout: 1500 })
  client.on('error', () => {})
  void client.connect().catch(() => {})
  return client
}

export async function cachePublic<T>(key: readonly string[], load: () => PromiseLike<T>, seconds = 45): Promise<T> {
  const redis = cacheClient()
  let address: string | undefined
  if (redis?.status === 'ready') {
    try {
      const version = await redis.get(generation) ?? '0'
      const slug = createHash('sha256').update(JSON.stringify(key)).digest('hex')
      address = 'voting-desk:catalog:' + version + ':' + slug
      const cached = await redis.get(address)
      if (cached) return JSON.parse(cached) as T
    } catch {}
  }
  const data = await load()
  if (redis && address) void redis.set(address, JSON.stringify(data), 'EX', seconds).catch(() => {})
  return data
}

export async function invalidatePublicCatalog() {
  const redis = cacheClient()
  if (redis?.status === 'ready') await redis.incr(generation).catch(() => {})
}
