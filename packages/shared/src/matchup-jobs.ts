import type { Queue } from 'bullmq'

export const closingQueueName = 'matchup-close'
export const closingJobName = 'close-matchup'
export type ClosingJob = { id: string; time: number }
export const emailQueueName = 'email-notifications'
export const emailJobName = 'deliver-notification'
export type EmailJob = { id: string }

export async function scheduleClosing(queue: Queue<ClosingJob>, id: string, votingEndsAt: Date) {
  const time = votingEndsAt.getTime()
  const jobId = 'close-' + id
  const delay = Math.max(0, time - Date.now())
  await queue.add(closingJobName, { id, time }, {
    jobId, delay, removeOnComplete: true, removeOnFail: true, attempts: 5,
    backoff: { type: 'exponential', delay: 1000 },
  })
  const job = await queue.getJob(jobId)
  if (!job || job.data.time === time || await job.getState() !== 'delayed') return
  try {
    await job.changeDelay(delay)
    await job.updateData({ id, time })
  } catch (error) {
    if (await job.getState() === 'delayed') throw error
  }
}
