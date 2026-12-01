import { Queue } from 'bullmq'
import { closingQueueName, scheduleClosing, redisConnection, type ClosingJob } from '@voting/shared'
import { redisUrl } from '@voting/validation'

export async function scheduleMatchupClose(id: string, deadline: Date) {
  const queue = new Queue<ClosingJob>(closingQueueName, {
    connection: { ...redisConnection(redisUrl.parse(process.env.REDIS_URL)), maxRetriesPerRequest: 1,
      connectTimeout: 2500, commandTimeout: 3500, retryStrategy: () => null },
  })
  queue.on('error', () => console.error('Matchup close queue unavailable'))
  try {
    await scheduleClosing(queue, id, deadline)
  } catch {
    // The worker rebuilds closing jobs from PostgreSQL.
  } finally {
    await queue.close().catch(() => {})
  }
}
