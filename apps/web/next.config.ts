import type { NextConfig } from 'next'

const config: NextConfig = {
  transpilePackages: ['@voting/database', '@voting/i18n', '@voting/shared', '@voting/validation'],
  serverExternalPackages: ['argon2', 'bullmq', 'ioredis', 'pg'],
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [{
      source: '/verify-email',
      headers: [
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Cache-Control', value: 'no-store' },
      ],
    }]
  },
}

export default config
