import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { createTestAdmin, createTestPoll, deleteTestAccount, deleteTestPoll } from '../packages/database/tests/fixtures'

test('matchup page views are recorded and read only by desk admins', async ({ page, request }) => {
  const poll = await createTestPoll()
  const email = 'desk-report-' + randomUUID() + '@example.test'
  const password = 'Desk report fixture passphrase'
  try {
    await createTestAdmin(email, password)
    expect((await request.get('/api/v1/admin/analytics')).status()).toBe(403)
    expect((await request.get('/api/v1/admin/overview')).status()).toBe(403)
    const endpoint = '/api/v1/comparisons/' + poll.id + '/view'
    const tracked = page.waitForResponse((response) => response.url().includes(endpoint))
    await page.goto(poll.path)
    expect((await tracked).status()).toBe(204)
    await page.goto('/sign-in')
    await page.getByLabel('Email', { exact: true }).fill(email)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page).toHaveURL(/\/account$/)
    const summary = await page.request.get('/api/v1/admin/overview')
    expect(summary.ok()).toBeTruthy()
    expect(await summary.json()).toMatchObject({ online: expect.any(String), collected: expect.any(String) })
    const analytics = await page.request.get('/api/v1/admin/analytics?days=7')
    expect(analytics.ok()).toBeTruthy()
    expect(await analytics.json()).toMatchObject({
      days: 7, matches: expect.arrayContaining([{ id: poll.id, visits: '1' }]),
    })
    await page.goto('/admin/analytics')
    await expect(page.getByRole('heading', { name: 'Desk analytics' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Most viewed' })).toBeVisible()
  } finally {
    await deleteTestPoll(poll.id)
    await deleteTestAccount(email)
  }
})
