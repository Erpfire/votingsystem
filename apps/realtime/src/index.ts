import { createServer } from 'node:http'
import { createAdapter } from '@socket.io/redis-adapter'
import Redis from 'ioredis'
import { Server } from 'socket.io'
import { z } from 'zod'
import { createDatabase, votingInfo, type PublicVoteResults } from '@voting/database'
import { redisConnection } from '@voting/shared'
import { port, redisUrl, authOrigin } from '@voting/validation'
import { startOutbox } from './outbox'

const listenPort = port.parse(process.env.REALTIME_PORT ?? '4000')
const origin = authOrigin.parse(process.env.AUTH_URL ?? 'http://localhost:3000')
const publisher = new Redis({ ...redisConnection(redisUrl.parse(process.env.REDIS_URL)), lazyConnect: true })
const subscriber = publisher.duplicate()
for (const client of [publisher, subscriber]) {
  client.on('error', () => console.error('Realtime Redis connection error'))
}
const ready = () => publisher.status === 'ready' && subscriber.status === 'ready'
const { db, pool } = createDatabase()
pool.on('error', () => console.error('Realtime PostgreSQL pool error'))
const room = (id: string) => 'comparison:' + id

const server = createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/healthz') {
    response.writeHead(ready() ? 200 : 503, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ status: ready() ? 'ok' : 'unavailable', service: 'realtime' }))
    return
  }
  response.writeHead(404).end()
})

type Events = { 'vote:results': (result: PublicVoteResults) => void }
type ClusterEvents = { 'outbox:deliver': (result: PublicVoteResults, ack: (received: boolean) => void) => void }
type Data = { comparisonId: string }
const io = new Server<never, Events, ClusterEvents, Data>(server, {
  transports: ['websocket'],
  allowRequest: (request, callback) => callback(null, !request.headers.origin || request.headers.origin === origin),
  maxHttpBufferSize: 4096,
  perMessageDeflate: false,
})
await Promise.all([publisher.connect(), subscriber.connect()])
io.adapter(createAdapter(publisher, subscriber, { key: 'voting-desk-socket', requestsTimeout: 2000 }))

io.use(async (socket, next) => {
  const id = z.uuid().safeParse(socket.handshake.auth.comparisonId)
  try {
    if (!id.success || !await votingInfo(db, id.data)) return next(new Error('Matchup not found.'))
    socket.data.comparisonId = id.data
    next()
  } catch {
    next(new Error('Matchup is temporarily unavailable.'))
  }
})

io.on('connection', (socket) => { void socket.join(room(socket.data.comparisonId)) })

function deliver(result: PublicVoteResults) {
  io.local.to(room(result.comparisonId)).emit('vote:results', result)
}
io.on('outbox:deliver', (result, ack) => { deliver(result); ack(true) })

const stopOutbox = startOutbox(db, pool, async (result) => {
  if (!ready()) throw new Error('Redis is not ready.')
  await io.serverSideEmitWithAck('outbox:deliver', result)
  deliver(result)
}, ready)

server.listen(listenPort, process.env.REALTIME_HOST || '127.0.0.1', () => console.log('Realtime health service ready'))

async function stop() {
  await stopOutbox()
  await io.close()
  publisher.disconnect()
  subscriber.disconnect()
  await pool.end()
}
process.once('SIGTERM', () => { void stop() })
process.once('SIGINT', () => { void stop() })
