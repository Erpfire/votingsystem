import type { MetadataRoute } from 'next'
import { absolutePath } from '@/lib/localization'

export const dynamic = 'force-dynamic'

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/admin/', '/account', '/verify-email', '/api/'] },
    sitemap: absolutePath('/sitemap.xml') }
}
