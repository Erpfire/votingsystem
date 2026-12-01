import { pushPublicKey } from '@voting/validation'

export function browserReminderKey() {
  const result = pushPublicKey.safeParse(process.env.VAPID_PUBLIC_KEY)
  return result.success ? result.data : undefined
}
