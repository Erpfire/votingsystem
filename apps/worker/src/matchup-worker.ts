import { DelayedError, Queue, Worker } from 'bullmq'
import {
  claimNotification, closeMatchup, collectDailyReminders, finishNotification, upcomingPollClosures,
  unsentNotifications, type Database,
} from '@voting/database'
import {
  closingJobName, closingQueueName, emailJobName, emailQueueName, redisConnection, scheduleClosing,
  type ClosingJob, type EmailJob,
} from '@voting/shared'

type Mail = { to: string; subject: string; text: string; messageId: string }

export function startMatchupWorker(db: Database, redisUrl: string, origin: string, send: (mail: Mail) => Promise<unknown>) {
  const connection = { ...redisConnection(redisUrl), maxRetriesPerRequest: 1, commandTimeout: 5000 }
  const workerConnection = { ...connection, maxRetriesPerRequest: null, commandTimeout: undefined }
  const closing = new Queue<ClosingJob>(closingQueueName, { connection })
  const notifications = new Queue<EmailJob>(emailQueueName, { connection })
  const report = () => console.error('Matchup background jobs are temporarily unavailable.')
  closing.on('error', report)
  notifications.on('error', report)

  const closer = new Worker<ClosingJob>(closingQueueName, async (job, token) => {
    if (job.name !== closingJobName) throw new Error('Unknown closing job.')
    const outcome = await closeMatchup(db, job.data.id)
    if (outcome.status === 'wait') {
      await job.moveToDelayed(outcome.until.getTime(), token)
      throw new DelayedError()
    }
    if (outcome.status === 'closed') await sendPending()
  }, { connection: workerConnection })

  const mailer = new Worker<EmailJob>(emailQueueName, async (job) => {
    if (job.name !== emailJobName) throw new Error('Unknown notification job.')
    const message = await claimNotification(db, job.data.id)
    if (!message) return
    try {
      await send({ to: message.to, subject: message.subject,
        text: message.body + '\n\n' + new URL(message.path, origin).toString(),
        messageId: '<' + message.id + '@' + new URL(origin).hostname + '>',
      })
      await finishNotification(db, message.id, true)
    } catch (error) {
      await finishNotification(db, message.id, false)
      throw error
    }
  }, { connection: workerConnection, concurrency: 4 })

  closer.on('error', report)
  mailer.on('error', report)
  closer.on('failed', () => console.error('Matchup closing job failed'))
  mailer.on('failed', () => console.error('Notification delivery failed'))

  async function sendPending() {
    const list = await unsentNotifications(db)
    if (list.length) await notifications.addBulk(list.map(({ id }) => ({
      name: emailJobName, data: { id }, opts: {
        jobId: 'delivery-' + id, attempts: 5, backoff: { type: 'exponential' as const, delay: 1000 },
        removeOnComplete: true, removeOnFail: true,
      },
    })))
  }

  let scan: Promise<void> | undefined
  const recover = () => {
    if (scan) return
    scan = (async () => {
      const matches = await upcomingPollClosures(db)
      for (const { id, votingEndsAt } of matches) await scheduleClosing(closing, id, votingEndsAt)
      await collectDailyReminders(db)
      await sendPending()
    })().catch(report).finally(() => { scan = undefined })
  }
  const timer = setInterval(recover, 60_000)
  recover()
  return async () => {
    clearInterval(timer)
    await Promise.all([closer.close(), mailer.close(), scan])
    await Promise.all([closing.close(), notifications.close()])
  }
}
