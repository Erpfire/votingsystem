export function realtimeUrl() {
  if (process.env.REALTIME_URL) return process.env.REALTIME_URL
  const web = new URL(process.env.AUTH_URL || 'http://localhost:3000')
  if (!['localhost', '127.0.0.1', '[::1]'].includes(web.hostname)) return undefined
  web.port = process.env.REALTIME_PORT || '4000'
  return web.origin
}
