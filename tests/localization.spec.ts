import { expect, test } from '@playwright/test'

const matchup = '/politics/narendra-modi-vs-rahul-gandhi'

test('switches the same poll to Hindi and serves localized metadata without changing totals', async ({ page, request }) => {
  await page.goto('/en' + matchup)
  await expect(page.getByRole('heading', { name: 'Narendra Modi vs Rahul Gandhi', level: 1 })).toBeVisible()
  const before = await page.locator('.candidate-votes strong').allTextContents()
  await expect(page.locator('link[rel="alternate"][hreflang="hi"]'))
    .toHaveAttribute('href', new URL('/hi' + matchup, process.env.AUTH_URL).href)
  await page.getByRole('link', { name: 'हिन्दी', exact: true }).click()
  await expect(page).toHaveURL(new RegExp('/hi' + matchup + '$'))
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
  await expect(page.getByRole('heading', { name: 'नरेंद्र मोदी बनाम राहुल गांधी', level: 1 })).toBeVisible()
  expect(await page.locator('.candidate-votes strong').allTextContents()).toEqual(before)

  const sitemap = await (await request.get('/sitemap.xml')).text()
  expect(sitemap).toContain('/en' + matchup)
  expect(sitemap).toContain('/hi' + matchup)
  expect((await request.get('/zz' + matchup)).status()).toBe(404)
  const data = await (await request.get('/api/v1/comparisons/narendra-modi-vs-rahul-gandhi?locale=hi')).json()
  expect(data.title).toBe('नरेंद्र मोदी बनाम राहुल गांधी')
})

test('lets an admin manage languages and open the translation matrix', async ({ page }) => {
  await page.goto('/sign-in')
  await page.getByLabel('Email', { exact: true }).fill(process.env.BOOTSTRAP_ADMIN_EMAIL!)
  await page.getByLabel('Password', { exact: true }).fill(process.env.BOOTSTRAP_ADMIN_PASSWORD!)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('link', { name: 'Open admin area' }).click()
  await page.getByRole('link', { name: 'Languages', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Languages', level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'Translations', exact: true }).click()
  await page.getByRole('link', { name: 'Narendra Modi vs Rahul Gandhi · Translated' }).click()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('नरेंद्र मोदी बनाम राहुल गांधी')
})


test('all ten launch languages share the same matchup and Arabic renders right to left', async ({ page, request }) => {
  const expected = ['en', 'hi', 'bn', 'ta', 'te', 'mr', 'gu', 'kn', 'ml', 'ar']
  const directory = await (await request.get('/api/v1/languages')).json()
  expect(directory.map(({ code }: { code: string }) => code)).toEqual(expect.arrayContaining(expected))
  const localized = await Promise.all(expected.map(async (code) => {
    const response = await request.get('/api/v1/comparisons/narendra-modi-vs-rahul-gandhi?locale=' + code)
    expect(response.ok()).toBeTruthy()
    return response.json()
  }))
  expect(new Set(localized.map(({ title }) => title)).size).toBe(expected.length)
  expect(new Set(localized.map(({ id }) => id)).size).toBe(1)
  for (const match of localized) {
    expect(match.stateBreakdown).toEqual(localized[0].stateBreakdown)
    const totals = (row: typeof match) => row.candidates.map(({ id, totalVotes }: { id: string; totalVotes: string }) => [id, totalVotes])
    expect(totals(match)).toEqual(totals(localized[0]))
  }
  const sitemap = await (await request.get('/sitemap.xml')).text()
  for (const code of expected) expect(sitemap).toContain('/' + code + matchup)
  await page.setViewportSize({ width: 375, height: 900 })
  await page.goto('/en' + matchup)
  await page.getByRole('link', { name: 'العربية', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('heading', { name: 'ناريندرا مودي مقابل راهول غاندي', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'صوّت لصالح ناريندرا مودي' })).toBeVisible()
  expect(await page.locator('body').evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(375)
  for (const code of expected.filter((entry) => entry !== 'ar')) {
    await page.goto('/' + code + matchup)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await expect(page.locator('html')).toHaveAttribute('lang', code)
    expect(await page.locator('body').evaluate((element) => element.scrollWidth), code).toBeLessThanOrEqual(375)
  }
})
