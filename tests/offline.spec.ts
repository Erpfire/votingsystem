import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { createTestPoll, deleteTestPoll } from '../packages/database/tests/fixtures'

test('the admin can schedule collected votes and the separate worker releases them', async ({ page, request }) => {
  const poll = await createTestPoll()
  try {
    expect((await request.get('/api/v1/admin/vote-batches')).status()).toBe(403)
    await page.goto('/sign-in')
    await page.getByLabel('Email', { exact: true }).fill(process.env.BOOTSTRAP_ADMIN_EMAIL!)
    await page.getByLabel('Password', { exact: true }).fill(process.env.BOOTSTRAP_ADMIN_PASSWORD!)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await page.getByRole('link', { name: 'Open admin area' }).click()
    await page.getByRole('link', { name: 'Offline vote batches' }).click()
    await expect(page.getByRole('heading', { name: 'Offline vote batches' })).toBeVisible()
    const releaseAt = new Date(Date.now() + 2_500).toISOString()
    const id = randomUUID()
    const response = await page.request.post('/api/v1/admin/vote-batches', { data: {
      requestId: id, comparisonId: poll.id, contestantId: poll.contestantIds[0], stateCode: 'MH',
      totalVotes: 20, startAt: new Date().toISOString(), endAt: releaseAt,
      scheduleType: 'UNIFORM', steps: 1, notes: 'Local test only',
    } })
    expect(response.status()).toBe(201)
    expect((await response.json()).queued).toBe(true)
    const totals = '/api/v1/comparisons/' + poll.id + '/results'
    expect((await (await request.get(totals)).json()).totalVotes).toBe('0')
    await page.goto('/admin/vote-batches?id=' + id)
    await expect(page.getByText('COMPLETED · 20 of 20 votes published')).toBeVisible({ timeout: 12_000 })
    expect((await (await request.get(totals)).json()).totalVotes).toBe('20')
  } finally {
    await deleteTestPoll(poll.id)
  }
})
