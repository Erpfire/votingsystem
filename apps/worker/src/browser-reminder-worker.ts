import { sendNotification } from 'web-push'
import { claimPushReminders, finishPushReminder, type Database } from '@voting/database'
import { pushSettingsEnv, pushSubscriptionInput } from '@voting/validation'

export function startBrowserReminders(db: Database) {
  const settings = pushSettingsEnv.safeParse(process.env)
  if (!settings.success) return async () => {}
  const vapidDetails = {
    subject: settings.data.VAPID_CONTACT, publicKey: settings.data.VAPID_PUBLIC_KEY, privateKey: settings.data.VAPID_PRIVATE_KEY,
  }

  async function dispatch() {
    const claims = await claimPushReminders(db)
    await Promise.all(claims.map(async (claim) => {
      const { id, endpoint, p256dh, auth, locale, leaseAt, next } = claim
      const subscription = pushSubscriptionInput.safeParse({ endpoint, keys: { p256dh, auth }, locale })
      if (!subscription.success) {
        await finishPushReminder(db, id, leaseAt, next, true)
        return
      }
      const hindi = locale.toLowerCase().split('-')[0] === 'hi'
      const payload = JSON.stringify({
        title: hindi ? 'आज के मुकाबले तैयार हैं' : 'Today’s matchups are ready',
        body: hindi ? 'वोटिंग डेस्क खोलें और आज के मुकाबले देखें।' : 'Open Voting Desk to see today’s lineup.',
        path: '/' + encodeURIComponent(locale) + '#today-polls',
      })
      let gone = false
      try {
        await sendNotification(subscription.data, payload, {
          vapidDetails, timeout: 8000, TTL: 3600, topic: 'daily-voting-desk',
        })
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode
        if (status !== 404 && status !== 410) return
        gone = true
      }
      await finishPushReminder(db, id, leaseAt, next, gone)
    }))
  }

  let run: Promise<void> | undefined
  function check() {
    run ??= dispatch().catch(() => console.error('Browser reminder sweep failed')).finally(() => { run = undefined })
  }
  const timer = setInterval(check, 60_000)
  check()
  return async () => {
    clearInterval(timer)
    await run
  }
}
