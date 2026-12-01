import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { deleteTestContent } from '../packages/database/tests/fixtures'

test('opens the featured matchup, displays election imagery, and browses its category', async ({ page }) => {
  await page.goto('/')
  const photo = page.getByAltText('An ink-marked voter’s finger with the Indian flag')
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(100)
  await page.getByRole('link', { name: 'View featured matchup' }).click()
  await expect(page.getByRole('heading', { name: 'Narendra Modi vs Rahul Gandhi', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Compare the candidates' })).toBeVisible()
  await expect(page.getByText('Lok Sabha terms through 2024')).toHaveCount(2)
  await page.getByRole('navigation', { name: 'Breadcrumbs' }).getByRole('link', { name: 'Politics' }).click()
  await expect(page.getByRole('heading', { name: 'Politics' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Narendra Modi vs Rahul Gandhi/ })).toBeVisible()
})

test('protects admin endpoints and can upload, edit, and archive a contestant', async ({ page, request }) => {
  const ids: string[] = []
  const name = 'Test candidate ' + randomUUID().slice(0, 8)
  expect((await request.get('/api/v1/admin/contestants')).status()).toBe(403)
  await page.goto('/sign-in')
  await page.getByLabel('Email', { exact: true }).fill(process.env.BOOTSTRAP_ADMIN_EMAIL!)
  await page.getByLabel('Password', { exact: true }).fill(process.env.BOOTSTRAP_ADMIN_PASSWORD!)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('link', { name: 'Open admin area' }).click()
  await page.getByRole('link', { name: 'Contestants' }).click()
  try {
    await page.getByLabel('Name', { exact: true }).fill(name)
    await page.getByLabel('Short introduction').fill('Local test profile')
    await page.getByLabel('Description').fill('Profile for verification of the content editor.')
    await page.getByLabel('Contestant photo').setInputFiles('apps/web/public/editorial/india-polling-day.webp')
    await page.getByRole('button', { name: 'Save contestant' }).click()
    await expect(page).toHaveURL(/\?id=/, { timeout: 12_000 })
    ids.push(new URL(page.url()).searchParams.get('id')!)
    await expect(page.getByAltText('Current contestant image')).toBeVisible()
    expect((await page.request.get((await page.getByAltText('Current contestant image').getAttribute('src'))!))
      .headers()['content-type']).toBe('image/webp')
    await page.getByLabel('Name', { exact: true }).fill(name + ' edited')
    await page.getByRole('button', { name: 'Save contestant' }).click()
    await expect(page.getByRole('link', { name: name + ' edited · draft' })).toBeVisible()
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Archive' }).click()
    await expect(page.getByRole('link', { name: name + ' edited · archived' })).toBeVisible()
  } finally {
    await deleteTestContent(ids)
  }
})
