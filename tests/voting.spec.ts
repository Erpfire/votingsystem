import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { createTestAdmin, createTestPoll, deleteTestAccount, deleteTestPoll } from '../packages/database/tests/fixtures'

test('a visitor selects a state, completes the local voter check, and sees results immediately', async ({ page, request }) => {
  const poll = await createTestPoll('CAPTCHA_GUEST')
  try {
    await page.setViewportSize({ width: 390, height: 840 })
    await page.goto(poll.path)
    await expect(page.getByRole('region', { name: 'Votes by state' })).toContainText('State totals will appear')
    await page.getByRole('button', { name: 'Vote for Narendra Modi' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByLabel('State or union territory').selectOption('MH')
    const prompt = await dialog.locator('b').textContent()
    const digits = prompt!.split(' + ').map(Number)
    await dialog.getByLabel('Voter check', { exact: true }).fill(String(digits[0] + digits[1]))
    await dialog.getByRole('button', { name: 'Cast vote' }).click()
    await expect(page.getByText('Your vote was recorded.', { exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Votes by state' })).toContainText('Maharashtra')
    await expect(page.getByText('100%', { exact: true })).toBeVisible()

    const totals = await (await request.get('/api/v1/comparisons/' + poll.id + '/results')).json()
    expect(totals).toMatchObject({ totalVotes: '1', states: [{ stateCode: 'MH', totalVotes: '1' }] })
    expect(totals.contestants[0]).not.toHaveProperty('onlineVotes')
    await page.goto(poll.path + '?pick=' + poll.contestantIds[1])
    await expect(page.getByText('Friend’s pick', { exact: true })).toBeVisible()
    await expect(page.getByText('Your pick', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Vote for Rahul Gandhi' })).toHaveCount(0)
    await page.goto('/en/picks')
    await expect(page.getByRole('heading', { name: 'My picks' })).toBeVisible()
    const choice = page.locator('li').filter({ hasText: 'Voting test matchup' })
    await expect(choice).toContainText('Narendra Modi')
    await expect(choice).toContainText('Pending')
  } finally {
    await deleteTestPoll(poll.id)
  }
})

test('a signed-in voter can save a state and vote with one click', async ({ page }) => {
  const poll = await createTestPoll('ONE_PER_ACCOUNT')
  const email = 'voting-' + randomUUID() + '@example.test'
  const password = 'Local demo voting password'
  try {
    await createTestAdmin(email, password)
    await page.goto('/sign-in')
    await page.getByLabel('Email', { exact: true }).fill(email)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page).toHaveURL(/\/account$/)
    await page.getByLabel('Preferred voting state').selectOption('DL')
    await page.getByRole('button', { name: 'Save voting preference' }).click()
    await expect(page.getByText('Voting preference saved.')).toBeVisible()
    await page.goto(poll.path)
    await page.getByRole('button', { name: 'Vote for Rahul Gandhi' }).click()
    await expect(page.getByText('Your vote was recorded.', { exact: true })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Votes by state' })).toContainText('Delhi')
  } finally {
    await deleteTestPoll(poll.id)
    await deleteTestAccount(email)
  }
})

test('50 parallel HTTP requests commit 50 unique votes and their state counts', async ({ playwright, request, baseURL }) => {
  const poll = await createTestPoll()
  const visitors = await Promise.all(Array.from({ length: 50 }, () => playwright.request.newContext({ baseURL })))
  try {
    const endpoint = '/api/v1/comparisons/' + poll.id + '/votes'
    const sessions = await Promise.all(visitors.map((visitor) =>
      visitor.post('/api/v1/voter-session', { data: { comparisonId: poll.id } }),
    ))
    expect(sessions.every((response) => response.ok())).toBe(true)
    const submissions = await Promise.all(visitors.map((visitor, index) =>
      visitor.post(endpoint, { data: {
        contestantId: poll.contestantIds[index % 2], stateCode: 'MH', idempotencyKey: randomUUID(),
      } }),
    ))
    expect(submissions.map((response) => response.status())).toEqual(Array(50).fill(201))
    const totals = await (await request.get('/api/v1/comparisons/' + poll.id + '/results')).json()
    expect(totals.totalVotes).toBe('50')
    expect(totals.contestants.map((contestant: { totalVotes: string }) => contestant.totalVotes)).toEqual(['25', '25'])
    expect(totals.states.map((state: { totalVotes: string }) => state.totalVotes)).toEqual(['25', '25'])
  } finally {
    await Promise.all(visitors.map((visitor) => visitor.dispose()))
    await deleteTestPoll(poll.id)
  }
})
