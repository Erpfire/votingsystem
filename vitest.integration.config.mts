import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { include: ['packages/**/tests/*.integration.ts', 'apps/**/tests/*.integration.ts'] },
})
