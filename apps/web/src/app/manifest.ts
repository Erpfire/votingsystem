import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Voting Desk',
    short_name: 'Voting Desk',
    description: 'Independent community polls and live results by Indian state.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f9f6ed',
    theme_color: '#15283a',
    icons: [
      { src: '/app-icons/desk-192.png', type: 'image/png', sizes: '192x192', purpose: 'any' },
      { src: '/app-icons/desk-512.png', type: 'image/png', sizes: '512x512', purpose: 'maskable' },
    ],
  }
}
