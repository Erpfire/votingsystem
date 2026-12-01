import { defineConfig } from '@playwright/test'

const baseURL = process.env.AUTH_URL ?? 'http://localhost:3000'
const healthURL = 'http://127.0.0.1:' + (process.env.REALTIME_PORT ?? '4000') + '/healthz'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 40_000,
  use: { baseURL },
  webServer: [
    { command: 'pnpm --filter @voting/web start', url: baseURL, timeout: 30_000 },
    { command: 'pnpm --filter @voting/worker start', wait: { stdout: /Account verification worker ready/ } },
    { command: 'pnpm --filter @voting/realtime start', url: healthURL },
  ],
})
