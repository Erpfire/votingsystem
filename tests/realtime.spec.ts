import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext, type WebSocketRoute } from '@playwright/test'
import { createTestPoll, deleteTestPoll } from '../packages/database/tests/fixtures'

async function cast(writer: APIRequestContext, poll: Awaited<ReturnType<typeof createTestPoll>>) {
  await writer.post('/api/v1/voter-session', { data: { comparisonId: poll.id } })
  const response = await writer.post('/api/v1/comparisons/' + poll.id + '/votes', { data: {
    contestantId: poll.contestantIds[0], stateCode: 'MH', idempotencyKey: randomUUID(),
  } })
  expect(response.status()).toBe(201)
}

test('a second browser sees committed votes immediately and a different room stays unchanged', async ({ browser, request }) => {
  const [poll, unrelated] = await Promise.all([createTestPoll(), createTestPoll()])
  const watcher = await browser.newPage()
  const other = await browser.newPage()
  try {
    await Promise.all([watcher.goto(poll.path), other.goto(unrelated.path)])
    await expect(watcher.getByText('Live results', { exact: true })).toBeVisible()
    await expect(other.getByText('Live results', { exact: true })).toBeVisible()
    await cast(request, poll)
    await expect(watcher.getByText('100%', { exact: true })).toBeVisible()
    await expect(watcher.getByText('Maharashtra', { exact: true })).toBeVisible()
    await expect(other.locator('.candidate-votes strong')).toHaveText(['0', '0'])
  } finally {
    await Promise.all([watcher.close(), other.close()])
    await Promise.all([deleteTestPoll(poll.id), deleteTestPoll(unrelated.id)])
  }
})

test('reconnecting fetches the current totals after missing websocket messages', async ({ page, request }) => {
  const poll = await createTestPoll()
  const connections: WebSocketRoute[] = []
  await page.routeWebSocket('**/socket.io/**', (ws) => {
    connections.push(ws)
    const server = ws.connectToServer()
    if (connections.length === 1) server.onMessage((message) => {
      if (!String(message).includes('vote:results')) ws.send(message)
    })
  })
  try {
    await page.goto(poll.path)
    await expect(page.getByText('Live results', { exact: true })).toBeVisible()
    await expect(page.locator('.candidate-votes strong')).toHaveText(['0', '0'])
    await cast(request, poll)
    await expect(page.locator('.candidate-votes strong')).toHaveText(['0', '0'])
    const fetched = page.waitForResponse((response) => response.url().endsWith('/' + poll.id + '/results'))
    await connections[0].close({ code: 1012, reason: 'Test reconnect' })
    expect((await fetched).ok()).toBe(true)
    await expect(page.getByText('100%', { exact: true })).toBeVisible()
  } finally {
    await deleteTestPoll(poll.id)
  }
})
