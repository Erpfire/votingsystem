import type { Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { getCurrentAccount } from '@/lib/auth'
import { getDefaultLocale } from '@/lib/database'
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/600.css'
import '@fontsource/dm-sans/700.css'
import '@fontsource/barlow-condensed/700.css'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'Voting Desk', template: '%s | Voting Desk' },
  description: 'Independent community polls and side-by-side comparisons.',
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection()
  const [{ code, direction }, account] = await Promise.all([getDefaultLocale(), getCurrentAccount()])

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
            <div className="masthead-links">
              <Link href="/#browse-polls" className="nav-link">Matchups</Link>
              <Link href={account ? '/account' : '/sign-in'} className="button">{account ? 'My account' : 'Sign in'}</Link>
            </div>
          </nav>
        </header>
        <main id="main" className="site-width main-content">{children}</main>
        <footer className="site-width footer">
          <Link href="/">Voting Desk</Link><p>Independent community polling</p>
        </footer>
      </body>
    </html>
  )
}
