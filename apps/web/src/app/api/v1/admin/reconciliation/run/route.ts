import { Queue } from 'bullmq'
import { reconciliationJobName, reconciliationQueueName, redisConnection } from '@voting/shared'
import { redisUrl } from '@voting/validation'
import { batchAdmin } from '@/lib/admin-batches'
import { sameOrigin } from '@/lib/request-origin'

export async function POST(request: Request) {
  if (!await batchAdmin() || !sameOrigin(request)) return Response.json({ error: 'Access denied.' }, { status: 403 })
  const queue = new Queue(reconciliationQueueName, {
    connection: { ...redisConnection(redisUrl.parse(process.env.REDIS_URL)), maxRetriesPerRequest: 1,
      commandTimeout: 2500, connectTimeout: 2500, retryStrategy: () => null },
  })
  queue.on('error', () => console.error('Reconciliation queue unavailable'))
  try {
    await queue.add(reconciliationJobName, {}, { removeOnComplete: true, removeOnFail: 20 })
    return Response.json({ queued: true }, { status: 202 })
  } catch {
    return Response.json({ error: 'The reconciliation queue is unavailable.' }, { status: 503 })
  } finally {
    await queue.close().catch(() => {})
  }
}
