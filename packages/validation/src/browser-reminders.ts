import { z } from 'zod'
import { localeCode } from './localization'

export const pushPublicKey = z.base64url().length(87)
export const pushPrivateKey = z.base64url().length(43)
export const pushContact = z.url({ protocol: /^(mailto|https)$/ })
const pushIsAllowed = (endpoint: string) => {
  const url = new URL(endpoint)
  const host = url.hostname
  return !url.username && !url.password && !url.port && !url.hash && url.pathname.length > 1
    && (host === 'fcm.googleapis.com' || host === 'updates.push.services.mozilla.com'
      || host.endsWith('.push.apple.com') || host.endsWith('.notify.windows.com'))
}

export const pushSubscriptionInput = z.object({
  endpoint: z.string().max(2048).pipe(z.url({ protocol: /^https$/ })).refine(pushIsAllowed, 'Unsupported browser push provider.'),
  keys: z.object({ p256dh: pushPublicKey, auth: z.base64url().length(22) }),
  locale: localeCode,
})

export type PushSubscriptionInput = z.output<typeof pushSubscriptionInput>

export const pushSettingsEnv = z.object({
  VAPID_CONTACT: pushContact, VAPID_PUBLIC_KEY: pushPublicKey, VAPID_PRIVATE_KEY: pushPrivateKey,
})
