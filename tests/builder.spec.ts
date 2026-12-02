import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { createTestAdmin, deleteTestAccount, deleteTestPoll, removeTestSuggestions } from '../packages/database/tests/fixtures'

const seed = {
  modi: 'a7c6b673-c47d-4b44-9b34-fa5d5295b667',
  gandhi: 'c7204e61-6f5a-45e2-8a2c-a99c668501e0',
  simultaneous: 'c6465103-b4cf-4a46-9cd9-0e055df88102',
  mayoral: 'c97ec28f-a9a6-48a6-aab8-8a33a16deb52',
  ranked: '6c4864bd-969f-460d-8d5d-49de1552575a',
  elections: 'd585c830-03da-4437-8b47-bcdc075f2a7a',
}
const path = '/api/v1/suggestions?locale=en'
const password = 'Verified builder fixture passphrase'

async function signIn(page: Page, email: string) {
  await page.goto('/sign-in')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/\/account$/)
}

test('the public roster finds the same existing poll when the contestant order changes', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/en/build')
  await expect(page.getByRole('heading', { name: 'Build a matchup' })).toBeVisible()
  await page.getByRole('button', { name: 'Random pair' }).click()
  const first = page.getByLabel('First contestant')
  const second = page.getByLabel('Second contestant')
  expect(await first.inputValue()).toBeTruthy()
  expect(await second.inputValue()).not.toBe(await first.inputValue())
  // Clear either option before explicitly selecting the reversed pair.
  await first.selectOption('')
  await second.selectOption('')
  await first.selectOption(seed.gandhi)
  await second.selectOption(seed.modi)
  await expect(page.getByRole('link', { name: 'Open existing poll' })).toHaveAttribute('href', /narendra-modi-vs-rahul-gandhi$/)
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(360)
})

test('a verified account suggests a new pair, and only an admin can publish it or decline it', async ({ page, browser, request }) => {
  const tag = randomUUID()
  const voter = 'public-builder-' + tag + '@example.test'
  const admin = 'review-builder-' + tag + '@example.test'
  const editorContext = await browser.newContext()
  const editor = await editorContext.newPage()
  const proposal = { firstId: seed.simultaneous, secondId: seed.mayoral, categoryId: seed.elections, description: 'Builder fixture ' + tag }
  const cleanup: string[] = []
  try {
    await Promise.all([createTestAdmin(voter, password, 'USER'), createTestAdmin(admin, password)])
    const denied = await request.post(path, { data: proposal })
    expect(denied.status()).toBe(403)
    await signIn(page, voter)
    const legacy = await page.request.post(path, { data: { ...proposal, firstId: '92e59d77-8bdf-4345-afaa-b64bc5aede18' } })
    expect(legacy.status()).toBe(409)
    await page.goto('/en/build')
    await page.getByLabel('First contestant').selectOption(seed.simultaneous)
    await page.getByLabel('Second contestant').selectOption(seed.mayoral)
    const draftSection = page.locator('.builder-submit')
    await draftSection.getByRole('combobox', { name: 'Category', exact: true }).selectOption(seed.elections)
    await draftSection.getByLabel(/Why compare/).fill(proposal.description)
    await page.getByRole('button', { name: 'Submit for review' }).click()
    await expect(page.getByRole('status')).toHaveText('Your matchup is awaiting review.')
    await expect(page.getByText('Awaiting review', { exact: true })).toBeVisible()
    const reversed = await page.request.post(path, { data: { ...proposal, firstId: seed.mayoral, secondId: seed.simultaneous } })
    expect(reversed.status()).toBe(200)
    const { suggestionId } = await reversed.json()
    const reviewPath = '/api/v1/admin/suggestions/' + suggestionId
    expect((await page.request.post(reviewPath, { data: { action: 'approve' } })).status()).toBe(403)
    const pair = path + '&firstId=' + seed.mayoral + '&secondId=' + seed.simultaneous
    expect(await (await request.get(pair)).json()).toEqual({ href: null })

    await signIn(editor, admin)
    await editor.goto('/admin/suggestions')
    const review = editor.locator('li').filter({ hasText: proposal.description })
    const approved = editor.waitForResponse((response) => response.url().endsWith(reviewPath))
    await review.getByRole('button', { name: 'Approve' }).click()
    const approvedResponse = await approved
    expect(approvedResponse.ok()).toBeTruthy()
    const { comparisonId } = await approvedResponse.json()
    cleanup.push(comparisonId)
    await expect(review).toHaveCount(0)
    expect((await editor.request.post(reviewPath, { data: { action: 'approve' } })).status()).toBe(409)
    const { href } = await (await request.get(pair)).json()
    expect(href).toMatch(/^\/en\/elections\//)
    await page.goto(href)
    await expect(page.getByText(/Suggested by @test-voter-/)).toBeVisible()
    await expect(page.getByText(proposal.description)).toBeVisible()

    const alternative = await page.request.post(path, { data: { ...proposal, secondId: seed.ranked, description: 'Decline ' + tag } })
    expect(alternative.status()).toBe(201)
    const rejected = await editor.request.post('/api/v1/admin/suggestions/' + (await alternative.json()).suggestionId,
      { data: { action: 'reject' } })
    expect(await rejected.json()).toMatchObject({ status: 'REJECTED', comparisonId: null })
    await page.goto('/en/build')
    await expect(page.getByText('Approved', { exact: true })).toBeVisible()
    await expect(page.getByText('Declined', { exact: true })).toBeVisible()
  } finally {
    await editorContext.close()
    await removeTestSuggestions(voter)
    await Promise.all(cleanup.map(deleteTestPoll))
    await Promise.all([deleteTestAccount(voter), deleteTestAccount(admin)])
  }
})
