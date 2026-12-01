import { createHash } from 'node:crypto'
import { Queue } from 'bullmq'
import Redis from 'ioredis'
import { redisConnection, verificationJob, verificationQueue, type VerificationJob } from '@voting/shared'
import { redisUrl } from '@voting/validation'

let redis: Redis | undefined
let queue: Queue<VerificationJob> | undefined

function getRedis() {
  if (redis) return redis

  redis = new Redis({
    ...redisConnection(redisUrl.parse(process.env.REDIS_URL)),
    maxRetriesPerRequest: 1,
    connectTimeout: 3_000,
    commandTimeout: 4_000,
  })
  redis.on('error', () => console.error('Authentication Redis connection error'))
  return redis
}

function getQueue() {
  if (queue) return queue

  queue = new Queue<VerificationJob>(verificationQueue, {
    connection: getRedis(),
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1_000 },
      removeOnComplete: true,
      removeOnFail: { age: 3600, count: 100 },
    },
  })
  queue.on('error', () => console.error('Account verification queue connection error'))
  return queue
}

const rateKey = (purpose: string, identifier: string) =>
  ['auth', purpose, createHash('sha256').update(identifier).digest('hex')].join(':')

export async function requestVerification(email: string) {
  const redis = getRedis()
  const key = rateKey('registration', email)
  if (!await redis.set(key, '1', 'EX', 60, 'NX')) return

  try {
    await getQueue().add(verificationJob, { email })
  } catch (error) {
    await redis.del(key)
    throw error
  }
}

export async function allowLoginAttempt(email: string) {
  const key = rateKey('signin', email)
  const result = await getRedis().multi().incr(key).expire(key, 60, 'NX').exec()
  const attempts = result?.[0]
  return Boolean(attempts && !attempts[0] && typeof attempts[1] === 'number' && attempts[1] <= 15)
}
