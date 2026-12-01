import { Queue, Worker } from 'bullmq'
import { pendingReleases, reconcileVotes, type Database } from '@voting/database'
import {
  reconciliationJobName, reconciliationQueueName, redisConnection, releaseQueueName,
  synchronizeReleaseJobs, type ReleaseJob,
} from '@voting/shared'

export async function rebuildReleaseQueue(db: Database, queue: Queue<ReleaseJob>) {
  await synchronizeReleaseJobs(queue, await pendingReleases(db))
}

export function startBatchRecovery(db: Database, redisUrl: string, interval = 60_000) {
  const connection = { ...redisConnection(redisUrl), maxRetriesPerRequest: 1, commandTimeout: 5000 }
  const releases = new Queue<ReleaseJob>(releaseQueueName, { connection })
  const reconciliation = new Queue(reconciliationQueueName, { connection })
  const checker = new Worker(reconciliationQueueName, async (job) => {
    if (job.name !== reconciliationJobName) throw new Error('Unknown reconciliation job.')
    return reconcileVotes(db)
  }, { connection: { ...connection, maxRetriesPerRequest: null, commandTimeout: undefined } })

  const reportError = () => console.error('Batch recovery queue connection error')
  releases.on('error', reportError)
  reconciliation.on('error', reportError)
  checker.on('error', reportError)
  checker.on('failed', () => console.error('Vote reconciliation failed'))

  let current: Promise<void> | undefined
  let stopped = false
  const recover = () => {
    if (stopped || current) return current
    current = (async () => {
      await rebuildReleaseQueue(db, releases)
      await reconciliation.upsertJobScheduler('reconcile-ledgers', { every: 300_000 },
        { name: reconciliationJobName, opts: { removeOnComplete: true, removeOnFail: 20 } })
    })().catch(() => console.error('Batch recovery sweep failed.')).finally(() => { current = undefined })
    return current
  }

  const timer = setInterval(recover, interval)
  void recover()
  return async () => {
    stopped = true
    clearInterval(timer)
    await current
    await Promise.all([releases.close(), reconciliation.close(), checker.close()])
  }
}
