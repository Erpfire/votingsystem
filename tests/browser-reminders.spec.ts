import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

test('a browser can opt in and unsubscribe without an account', async ({ page, request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest).toMatchObject({ name: 'Voting Desk', display: 'standalone' })
  const endpoint = '/api/v1/reminders'
  const registration = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/' + randomUUID(),
    keys: { p256dh: 'A'.repeat(87), auth: 'A'.repeat(22) },
  }
  const invalid = await request.post(endpoint, { data: { ...registration, locale: 'en', endpoint: 'https://example.test/endpoint' } })
  expect(invalid.status()).toBe(400)
  await page.addInitScript((data) => {
    Object.defineProperty(PushManager.prototype, 'getSubscription', { value: async () => null })
    Object.defineProperty(PushManager.prototype, 'subscribe', { value: async () => ({ toJSON: () => data, unsubscribe: async () => true }) })
  }, registration)
  try {
    await page.goto('/en/picks')
    await page.getByRole('button', { name: 'Remind me tomorrow' }).click()
    await expect(page.getByText('Browser reminders are on for this device.')).toBeVisible()
    expect(await (await page.request.get(endpoint)).json()).toMatchObject({ active: true })
    expect(await (await request.get(endpoint)).json()).toMatchObject({ active: false })
    await page.reload()
    await page.getByRole('button', { name: 'Turn off browser reminders' }).click()
    await expect(page.getByText('Browser reminders are off.')).toBeVisible()
    expect(await (await page.request.get(endpoint)).json()).toMatchObject({ active: false })
  } finally {
    await page.request.delete(endpoint)
  }
})
