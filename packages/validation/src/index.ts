import { z } from 'zod'

export const emailAddress = z.string().trim().toLowerCase().max(254).pipe(z.email())
export const personName = z.string().trim().min(1).max(100)
export const newPassword = z.string().min(12).max(128)
export const verificationToken = z.string().regex(/^[a-f0-9]{64}$/)

export const loginInput = z.object({
  email: emailAddress,
  password: z.string().min(1).max(128),
})

export const verificationInput = z.object({
  token: verificationToken,
  name: personName,
  password: newPassword,
})

export const databaseUrl = z.url({ protocol: /^postgres(?:ql)?$/ })
export const redisUrl = z.url({ protocol: /^rediss?$/ })
  .refine((value) => /^\/?\d*$/.test(new URL(value).pathname), 'Use a numeric Redis database')
export const authOrigin = z.url({ protocol: /^https?$/ })
  .refine((value) => {
    const url = new URL(value)
    return url.origin === value.replace(/\/$/, '')
  }, 'Use an origin without a path, credentials, or query')
  .transform((value) => new URL(value).origin)
export const port = z.coerce.number().int().min(1).max(65535)

export const workerEnv = z.object({
  DATABASE_URL: databaseUrl,
  REDIS_URL: redisUrl,
  AUTH_URL: authOrigin,
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: port,
  SMTP_SECURE: z.stringbool().default(false),
  SMTP_FROM: z.string().min(1),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
}).refine(
  (env) => Boolean(env.SMTP_USER) === Boolean(env.SMTP_PASSWORD),
  'Set both SMTP_USER and SMTP_PASSWORD to enable SMTP authentication',
)

export const seedEnv = z.object({
  BOOTSTRAP_ADMIN_EMAIL: emailAddress,
  BOOTSTRAP_ADMIN_PASSWORD: newPassword,
  BOOTSTRAP_ADMIN_NAME: personName,
})

export * from './content'

export * from './localization'

export * from './voting'

export * from './batches'

export * from './community'

export * from './suggestions'

export * from './browser-reminders'
