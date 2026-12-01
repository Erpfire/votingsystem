import type { Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { getDefaultLocale } from '../lib/database'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'Voting Desk', template: '%s | Voting Desk' },
  description: 'A community comparison and voting platform.',
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection()
  const { code, direction } = await getDefaultLocale()

  return (
    <html lang={code} dir={direction}>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="masthead">
          <nav aria-label="Main" className="site-width masthead-inner">
            <Link href="/" className="brand">
              <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
              <span>Voting Desk</span>
            </Link>
            <Link href="/sign-in" className="nav-link">Sign in</Link>
          </nav>
        </header>
        <main id="main" className="site-width main-content">{children}</main>
        <footer className="site-width footer">
          <p>Voting Desk</p>
          <span>Community polls</span>
        </footer>
      </body>
    </html>
  )
}
