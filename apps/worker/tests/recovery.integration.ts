import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { promisify } from 'node:util'
import { Queue } from 'bullmq'
import { expect, test } from 'vitest'
import { batchDetails, createDatabase, createVoteBatch, findAccountByEmail, readVoteResults } from '@voting/database'
import { redisConnection, releaseQueueName, type ReleaseJob } from '@voting/shared'
import { createTestPoll, deleteTestPoll } from '../../../packages/database/tests/fixtures'
import { startReleaseWorker } from '../src/release-worker'
import { rebuildReleaseQueue } from '../src/batch-recovery'

const execute = promisify(execFile)

test('rebuilds the same pending events after the worker stops and Redis loses all queued jobs', async () => {
  const { stdout } = await execute('docker', ['run', '--pull=never', '-d', '-p', '127.0.0.1::6379',
    'redis:7-alpine', 'redis-server', '--save', '', '--appendonly', 'no'])
  const container = stdout.trim()
  const { db, pool } = createDatabase()
  let poll: Awaited<ReturnType<typeof createTestPoll>> | undefined
  let worker: ReturnType<typeof startReleaseWorker> | undefined
  let queue: Queue<ReleaseJob> | undefined

  try {
    await expect.poll(async () => {
      try { return (await execute('docker', ['exec', container, 'redis-cli', 'ping'])).stdout.trim() } catch { return '' }
    }).toBe('PONG')
    const readUrl = async () => 'redis://' + (await execute('docker', ['port', container, '6379/tcp'])).stdout.trim()
    let url = await readUrl()
    const newQueue = () => new Queue<ReleaseJob>(releaseQueueName, { connection: {
      ...redisConnection(url), connectTimeout: 1500, commandTimeout: 2500, maxRetriesPerRequest: 1,
    } })
    poll = await createTestPoll()
    const { id, contestantIds } = poll
    const base = Date.now()
    const admin = (await findAccountByEmail(db, process.env.BOOTSTRAP_ADMIN_EMAIL!.trim().toLowerCase()))!
    const batch = await createVoteBatch(db, {
      requestId: randomUUID(), comparisonId: id, contestantId: contestantIds[0], stateCode: 'MH',
      totalVotes: 200, startAt: new Date(base), endAt: new Date(base + 16_000),
      scheduleType: 'CUSTOM', notes: 'Isolated Redis recovery test',
      milestones: [
        { scheduledAt: new Date(base + 300), voteIncrement: 40 },
        { scheduledAt: new Date(base + 9_000), voteIncrement: 160 },
      ],
    }, admin.id)
    worker = startReleaseWorker(db, url)
    queue = newQueue()
    await worker.waitUntilReady()
    await rebuildReleaseQueue(db, queue)
    const total = async () => (await readVoteResults(db, id)).totalVotes
    await expect.poll(total).toBe('40')
    await worker.close()
    worker = undefined
    await queue.close()
    queue = undefined
    await execute('docker', ['restart', '--timeout', '0', container])
    await expect.poll(async () => {
      try { return (await execute('docker', ['exec', container, 'redis-cli', 'ping'])).stdout.trim() } catch { return '' }
    }).toBe('PONG')
    url = await readUrl()
    queue = newQueue()
    expect((await batchDetails(db, batch.batch.id))?.events[1].status).toBe('PENDING')
    expect(await queue.getJob(batch.events[1].uniqueJobKey)).toBeUndefined()
    worker = startReleaseWorker(db, url)
    await worker.waitUntilReady()
    await rebuildReleaseQueue(db, queue)
    await rebuildReleaseQueue(db, queue)
    await expect.poll(total, { timeout: 14_000 }).toBe('200')
  } finally {
    await worker?.close()
    await queue?.close()
    if (poll) await deleteTestPoll(poll.id)
    await pool.end()
    await execute('docker', ['rm', '-f', container])
  }
}, 30_000)
