import { Queue } from 'bullmq'
import { ContentConflict, hasRole, pendingReleases, releaseQueueFailure } from '@voting/database'
import { redisConnection, releaseQueueName, synchronizeReleaseJobs, type ReleaseJob } from '@voting/shared'
import { redisUrl } from '@voting/validation'
import { getCurrentAccount } from './auth'
import { getDatabase } from './database'

export async function batchAdmin() {
  const account = await getCurrentAccount()
  return account && hasRole(account, ['SUPER_ADMIN', 'ADMIN']) ? account : null
}

let releaseQueue: Queue<ReleaseJob> | undefined
function queue() {
  if (releaseQueue) return releaseQueue
  releaseQueue = new Queue<ReleaseJob>(releaseQueueName, {
    connection: { ...redisConnection(redisUrl.parse(process.env.REDIS_URL)), connectTimeout: 2500,
      maxRetriesPerRequest: 1, commandTimeout: 3500, retryStrategy: (attempt) => attempt < 3 ? 250 : null },
  })
  releaseQueue.on('error', () => console.error('Offline release queue connection error'))
  return releaseQueue
}

export async function enqueueBatch(batchId: string) {
  const db = getDatabase()
  const pending = await pendingReleases(db, batchId)
  if (!pending.length) return true
  try {
    await synchronizeReleaseJobs(queue(), pending)
    return true
  } catch {
    const failed = releaseQueue
    releaseQueue = undefined
    await failed?.close().catch(() => {})
    await releaseQueueFailure(db, pending.map(({ uniqueJobKey }) => uniqueJobKey))
    return false
  }
}

export function batchError(error: unknown) {
  if (error instanceof ContentConflict) return Response.json({ error: error.message }, { status: 409 })
  console.error('Offline batch operation failed', error instanceof Error ? error.name : 'Unknown error')
  return Response.json({ error: 'The batch could not be saved.' }, { status: 500 })
}
