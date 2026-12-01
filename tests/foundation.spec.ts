import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import {
  createTestAdmin, deleteTestAccount, expireTestVerification, getTestAccount, suspendTestAccount,
} from '../packages/database/tests/fixtures'

const mailpit = 'http://127.0.0.1:58025'
const testPassword = 'A browser test password'
const temporaryEmail = () => 'phase-one-' + randomUUID() + '@example.test'

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/sign-in')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}

async function register(page: Page, email: string) {
  await page.goto('/register')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByRole('button', { name: 'Send verification link' }).click()
  await expect(page.getByRole('status')).toContainText('verification link will arrive shortly')
}

async function waitForVerificationEmail(request: APIRequestContext, email: string) {
  let messageId: string | undefined
  await expect.poll(async () => {
    const response = await request.get(mailpit + '/api/v1/messages')
    const { messages } = await response.json() as {
      messages: { ID: string; To: { Address: string }[] }[]
    }
    messageId = messages.find(({ To }) => To.some(({ Address }) => Address === email))?.ID
    return Boolean(messageId)
  }).toBe(true)

  const response = await request.get(mailpit + '/api/v1/message/' + messageId)
  const message = await response.json() as { Text: string }
  const link = message.Text.split(/\r?\n/).find((line) => line.includes('/verify-email?token='))?.trim()
  if (!link) throw new Error('Verification email did not contain an activation link')
  return link
}

test('featured matchup fits mobile and desktop and loads both placeholders', async ({ page, request }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Narendra Modi vs Rahul Gandhi' })).toBeVisible()
    await expect(page.locator('.candidate-votes')).toHaveCount(2)
    const portraits = page.locator('img[src^="/candidates/"]')
    await expect(portraits).toHaveCount(2)
    for (const portrait of await portraits.all()) {
      await expect(portrait).toBeVisible()
      await expect.poll(() => portrait.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(160)
    }
    const layout = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      numbers: getComputedStyle(document.querySelector('.candidate-votes strong')!).fontVariantNumeric,
    }))
    expect(layout).toEqual({ overflow: false, numbers: 'tabular-nums' })
  }

  const health = await request.get('http://127.0.0.1:' + (process.env.REALTIME_PORT ?? '4000') + '/healthz')
  expect(await health.json()).toEqual({ status: 'ok', service: 'realtime' })
})

test('verification email gates sign-in, handles duplicates, and permits one registration', async ({ page, request }) => {
  const email = temporaryEmail()
  try {
    await register(page, email)
    const link = await waitForVerificationEmail(request, email)
    await signIn(page, email, testPassword)
    await expect(page.getByRole('main').getByRole('alert')).toContainText('Sign-in failed')

    await page.goto(link)
    await page.getByLabel('Name', { exact: true }).fill('Test Voter')
    await page.getByLabel('Password', { exact: true }).fill(testPassword)
    await page.getByRole('button', { name: 'Verify and create account' }).click()
    await expect(page.getByRole('status')).toContainText('Email verified')

    await signIn(page, email, testPassword)
    await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible()
    await expect(page.getByText('Test Voter', { exact: true })).toBeVisible()
    await page.goto('/admin')
    await expect(page.getByRole('main').getByRole('alert')).toContainText('cannot access the admin area')

    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/$/)
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/sign-in$/)
    await page.goto(link)
    await expect(page.getByText('This verification link is invalid', { exact: false })).toBeVisible()
    await register(page, email)
    expect(await getTestAccount(email)).toMatchObject({ name: 'Test Voter', role: 'USER', status: 'ACTIVE' })
  } finally {
    await deleteTestAccount(email)
  }
})

test('rejects an expired confirmation link', async ({ page }) => {
  const email = temporaryEmail()
  try {
    const token = await expireTestVerification(email)
    await page.goto('/verify-email?token=' + token)
    await expect(page.getByRole('link', { name: 'Request a new verification link' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Verify and create account' })).toHaveCount(0)
  } finally {
    await deleteTestAccount(email)
  }
})

test('protects admin access for both admin roles and checks suspension per request', async ({ page }) => {
  await signIn(page, process.env.BOOTSTRAP_ADMIN_EMAIL!, process.env.BOOTSTRAP_ADMIN_PASSWORD!)
  await page.getByRole('link', { name: 'Open admin area' }).click()
  await expect(page.getByRole('heading', { name: 'Admin area' })).toBeVisible()

  await page.getByRole('link', { name: 'Your account' }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/$/)
  const email = temporaryEmail()
  try {
    await createTestAdmin(email, testPassword)
    await signIn(page, email, testPassword)
    await page.getByRole('link', { name: 'Open admin area' }).click()
    await expect(page.getByRole('heading', { name: 'Admin area' })).toBeVisible()
    await suspendTestAccount(email)
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/sign-in$/)
  } finally {
    await deleteTestAccount(email)
  }
})
