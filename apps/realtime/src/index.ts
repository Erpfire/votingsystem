import { createServer } from 'node:http'
import { port } from '@voting/validation'

const listenPort = port.parse(process.env.REALTIME_PORT ?? '4000')
const server = createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/healthz') {
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ status: 'ok', service: 'realtime' }))
    return
  }

  response.writeHead(404).end()
})

server.listen(listenPort, '127.0.0.1', () => console.log('Realtime health service ready'))
process.once('SIGTERM', () => server.close())
process.once('SIGINT', () => server.close())
