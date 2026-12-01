import type { Queue } from 'bullmq'
import { toReleaseJob, type QueuedRelease, type ReleaseJob } from './release-schedule'

export const reconciliationQueueName = 'vote-reconciliation'
export const reconciliationJobName = 'reconcile-ledgers'

export async function synchronizeReleaseJobs(queue: Queue<ReleaseJob>, events: QueuedRelease[]) {
  for (let i = 0; i < events.length; i += 100) {
    const group = events.slice(i, i + 100)
    await queue.addBulk(group.map(toReleaseJob))
    await Promise.all(group.map(async (event) => {
      const job = await queue.getJob(event.uniqueJobKey)
      const at = event.scheduledAt.getTime()
      if (!job || job.data.scheduledAt === at || await job.getState() !== 'delayed') return
      try {
        await job.changeDelay(Math.max(0, at - Date.now()))
        await job.updateData({ ...job.data, scheduledAt: at })
      } catch (error) {
        if (await job.getState() === 'delayed') throw error
      }
    }))
  }
}
