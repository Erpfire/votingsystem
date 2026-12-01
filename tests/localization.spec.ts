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
  expect((await request.get('/ar' + matchup)).status()).toBe(404)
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
