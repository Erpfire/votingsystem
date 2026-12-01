import { Worker } from 'bullmq'
import { startMatchupWorker } from './matchup-worker'
import { startBrowserReminders } from './browser-reminder-worker'
import { startBatchRecovery } from './batch-recovery'
import { startReleaseWorker } from './release-worker'
import nodemailer from 'nodemailer'
import { createDatabase, findAccountByEmail, issueVerificationToken } from '@voting/database'
import { redisConnection, verificationJob, verificationQueue, type VerificationJob } from '@voting/shared'
import { emailAddress, workerEnv } from '@voting/validation'

const env = workerEnv.parse(process.env)
const { db, pool } = createDatabase(env.DATABASE_URL)
const mail = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_SECURE,
  requireTLS: Boolean(env.SMTP_USER) && !env.SMTP_SECURE,
  disableFileAccess: true,
  disableUrlAccess: true,
  auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
  connectionTimeout: 15_000,
  greetingTimeout: 15_000,
  socketTimeout: 30_000,
})

const worker = new Worker<VerificationJob>(verificationQueue, async (job) => {
  if (job.name !== verificationJob) throw new Error('Unknown account verification job')
  const email = emailAddress.parse(job.data.email)
  if (await findAccountByEmail(db, email)) return

  const token = await issueVerificationToken(db, email)
  const url = new URL('/verify-email', env.AUTH_URL)
  url.searchParams.set('token', token)
  await mail.sendMail({
    from: env.SMTP_FROM,
    to: email,
    subject: 'Verify your Voting Desk email',
    text: [
      'Open this link to verify your email address and finish creating your Voting Desk account.',
      url.toString(),
      'The link expires in one hour. You can ignore this message if you did not request an account.',
    ].join('\n\n'),
  })
}, { connection: { ...redisConnection(env.REDIS_URL), maxRetriesPerRequest: null } })

worker.on('error', () => console.error('Account verification worker connection error'))
worker.on('failed', (job) => console.error('Account verification job failed', job?.id))
const releaseWorker = startReleaseWorker(db, env.REDIS_URL)
await Promise.all([worker.waitUntilReady(), releaseWorker.waitUntilReady()])
const stopRecovery = startBatchRecovery(db, env.REDIS_URL)
const stopMatchups = startMatchupWorker(db, env.REDIS_URL, env.AUTH_URL, (message) => mail.sendMail({ from: env.SMTP_FROM, ...message }))
const stopPush = startBrowserReminders(db)
console.log('Account verification worker ready')

async function stop() {
  await Promise.all([worker.close(), releaseWorker.close(), stopRecovery(), stopMatchups(), stopPush()])
  mail.close()
  await pool.end()
}

process.once('SIGTERM', () => { void stop() })
process.once('SIGINT', () => { void stop() })
