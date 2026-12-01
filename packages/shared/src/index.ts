export const verificationQueue = 'account-verification'
export const verificationJob = 'send-verification'
export const verificationLifetimeMs = 60 * 60 * 1000

export type VerificationJob = { email: string }

export function redisConnection(redisUrl: string) {
  const url = new URL(redisUrl)

  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 6379,
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0,
    tls: url.protocol === 'rediss:' ? { servername: url.hostname } : undefined,
  }
}

export * from './release-schedule'

export * from './batch-queue'

export * from './matchup-jobs'
