import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import type { Pool, PoolClient } from 'pg'
import { outboxEvents, readVoteResults, votingInfo, type Database, type PublicVoteResults } from '@voting/database'

const channel = 'voting_outbox'

export function startOutbox(db: Database, pool: Pool, publish: (result: PublicVoteResults) => Promise<void>, ready: () => boolean) {
  let stopped = false
  let listener: PoolClient | undefined
  let connecting = false
  let wake: NodeJS.Timeout | undefined
  let drain: Promise<void> | undefined

  function schedule() {
    if (stopped || wake) return
    wake = setTimeout(() => {
      wake = undefined
      if (!ready() || drain) return
      drain = flush().catch(() => console.error('Realtime outbox relay failed')).finally(() => { drain = undefined })
    }, 150)
  }

  async function flush() {
    const count = await db.transaction(async (tx) => {
      const { rows } = await tx.execute<{ acquired: boolean }>(
        sql`SELECT pg_try_advisory_xact_lock(hashtext('voting-outbox-relay')) AS acquired`,
      )
      if (!rows[0]?.acquired) return 0
      const entries = await tx.select({ id: outboxEvents.id, comparisonId: outboxEvents.comparisonId })
        .from(outboxEvents).where(and(eq(outboxEvents.status, 'PENDING'), eq(outboxEvents.eventType, 'VOTE_TOTAL_UPDATED')))
        .orderBy(asc(outboxEvents.id)).limit(500).for('update', { skipLocked: true })
      for (const id of new Set(entries.map(({ comparisonId }) => comparisonId))) {
        if (await votingInfo(tx, id)) await publish(await readVoteResults(tx, id))
      }
      if (entries.length) await tx.update(outboxEvents).set({ status: 'PUBLISHED', publishedAt: new Date() })
        .where(inArray(outboxEvents.id, entries.map(({ id }) => id)))
      return entries.length
    }, { isolationLevel: 'repeatable read' })
    if (count === 500) schedule()
  }

  async function listen() {
    if (connecting || listener || stopped) return
    connecting = true
    try {
      const connection = await pool.connect()
      if (stopped) { connection.release(); return }
      listener = connection
      connection.once('error', (error) => {
        if (listener !== connection) return
        listener = undefined
        connection.release(error)
      })
      connection.on('notification', (event) => { if (event.channel === channel) schedule() })
      try {
        await connection.query('LISTEN voting_outbox')
      } catch (error) {
        if (listener === connection) {
          listener = undefined
          connection.release(error as Error)
        }
      }
    } catch {
      // The periodic poll retries the listener and covers events missed on reconnect.
    } finally {
      connecting = false
    }
  }

  const poll = setInterval(() => { void listen(); schedule() }, 1000)
  void listen()
  schedule()
  return async () => {
    stopped = true
    clearInterval(poll)
    clearTimeout(wake)
    await drain
    const existing = listener
    listener = undefined
    existing?.release(true)
  }
}
