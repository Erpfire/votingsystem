import { DelayedError, Worker } from 'bullmq'
import { publishOfflineRelease, type Database } from '@voting/database'
import { redisConnection, releaseJobName, releaseQueueName, type ReleaseJob } from '@voting/shared'

export function startReleaseWorker(db: Database, redisUrl: string) {
  const worker = new Worker<ReleaseJob>(releaseQueueName, async (job, token) => {
    if (job.name !== releaseJobName) throw new Error('Unknown release job.')
    const result = await publishOfflineRelease(db, job.data.eventId)
    if (result.status === 'early') {
      await job.moveToDelayed(result.scheduledAt.getTime(), token)
      throw new DelayedError()
    }
  }, { connection: { ...redisConnection(redisUrl), maxRetriesPerRequest: null }, concurrency: 6 })
  worker.on('error', () => console.error('Vote release worker connection error'))
  worker.on('failed', (job) => console.error('Vote release job failed', job?.id))
  return worker
}
