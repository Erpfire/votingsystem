import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { createTestAdmin, createTestPoll, deleteTestAccount, deleteTestPoll, seedVerifiedVoteForTest } from '../packages/database/tests/fixtures'

test('a verified voter can discuss a matchup and opt in to reminders', async ({ page, request }) => {
  const poll = await createTestPoll()
  const email = 'forum-' + randomUUID() + '@example.test'
  const password = 'Local forum test password'
  const comments = '/api/v1/comparisons/' + poll.id + '/comments'
  try {
    expect((await request.post(comments, { data: { body: 'Guest post denied' } })).status()).toBe(401)
    await createTestAdmin(email, password, 'USER')
    await page.goto('/sign-in')
    await page.getByLabel('Email', { exact: true }).fill(email)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await page.getByLabel('Email me a daily voting reminder').check()
    await page.getByRole('button', { name: 'Save voting preference' }).click()
    await expect(page.getByText('Voting preference saved.')).toBeVisible()
    expect((await (await page.request.get('/api/v1/profile')).json()).dailyReminderOptIn).toBe(true)
    await page.goto(poll.path)
    await page.getByLabel('Your comment').fill('I would like to see a debate between these candidates.')
    await page.getByRole('button', { name: 'Post comment' }).click()
    await expect(page.getByText('I would like to see a debate between these candidates.')).toBeVisible()
    await page.getByRole('button', { name: 'Reply', exact: true }).click()
    await page.getByLabel('Your reply').fill('A televised discussion would be useful.')
    await page.getByRole('button', { name: 'Post reply' }).click()
    await expect(page.getByText('A televised discussion would be useful.')).toBeVisible()
  } finally {
    await deleteTestPoll(poll.id)
    await deleteTestAccount(email)
  }
})

test('a scheduled close delivers result and prize mail through the separate worker', async ({ page, request }) => {
  const poll = await createTestPoll()
  const email = 'closing-' + randomUUID() + '@example.test'
  try {
    await createTestAdmin(email, 'A local test password', 'USER')
    await seedVerifiedVoteForTest(email, poll.id, poll.contestantIds[0])
    await page.goto('/sign-in')
    await page.getByLabel('Email', { exact: true }).fill(process.env.BOOTSTRAP_ADMIN_EMAIL!)
    await page.getByLabel('Password', { exact: true }).fill(process.env.BOOTSTRAP_ADMIN_PASSWORD!)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page).toHaveURL(/\/account$/)
    const scheduled = await page.request.patch('/api/v1/admin/comparisons/' + poll.id, { data: {
      title: 'Closing test matchup', slug: poll.slug, description: 'Closing worker verification',
      status: 'PUBLISHED', categoryId: poll.categoryId, contestantIds: poll.contestantIds, prizePoolEnabled: true,
      votingStatus: 'OPEN', votingStartsAt: new Date(Date.now() - 60_000).toISOString(),
      votingEndsAt: new Date(Date.now() + 1_500).toISOString(),
    } })
    expect(scheduled.status()).toBe(200)
    const totals = '/api/v1/comparisons/' + poll.id + '/results'
    await expect.poll(async () => (await (await request.get(totals)).json()).votingStatus).toBe('CLOSED')
    await expect.poll(async () => {
      const mailbox = await (await request.get('http://127.0.0.1:58025/api/v1/messages')).json()
      return mailbox.messages.filter((item: { To: { Address: string }[] }) => item.To.some(({ Address }) => Address === email))
        .map((item: { Subject: string }) => item.Subject).sort()
    }, { timeout: 8_000 }).toEqual(['Voting Desk results are ready', 'Your Voting Desk prize claim'])
    await page.goto('/admin/prizes')
    await expect(page.getByText(email, { exact: true })).toBeVisible()
  } finally {
    await deleteTestPoll(poll.id)
    await deleteTestAccount(email)
  }
})
