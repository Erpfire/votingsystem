import type { Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { getCurrentAccount } from '@/lib/auth'
import { builderCopy, deskCopy, homePath } from '@voting/i18n'
import { currentLocale } from '@/lib/localization'
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/600.css'
import '@fontsource/dm-sans/700.css'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource-variable/noto-sans-devanagari'
import '@fontsource-variable/noto-sans-bengali'
import '@fontsource-variable/noto-sans-tamil'
import '@fontsource-variable/noto-sans-telugu'
import '@fontsource-variable/noto-sans-gujarati'
import '@fontsource-variable/noto-sans-kannada'
import '@fontsource-variable/noto-sans-malayalam'
import '@fontsource-variable/noto-sans-arabic'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.AUTH_URL || 'http://localhost:3000'),
  title: { default: 'Voting Desk', template: '%s | Voting Desk' },
  description: 'Independent community polls on Indian politics and elections.',
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection()
  const [{ code, direction }, account] = await Promise.all([currentLocale(), getCurrentAccount()])

  const copy = deskCopy(code)

  return (
    <html lang={code} dir={direction}>
      <body>
        <a className="skip-link" href="#main">{copy.skip}</a>
        <header className="masthead">
          <nav aria-label={copy.navigation} className="site-width masthead-inner">
            <Link href={homePath(code)} className="brand">
              <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
              <span>{copy.brand}</span>
            </Link>
            <div className="masthead-links">
              <Link href={homePath(code) + "/results"} className="nav-link results-link">{copy.overview}</Link>
              <Link href={homePath(code) + "/build"} className="nav-link">{builderCopy(code).title}</Link>
              <Link href={homePath(code) + "#browse-polls"} className="nav-link">{copy.matchups}</Link>
              <Link href={account ? '/account' : '/sign-in'} className="button">{account ? copy.account : copy.signIn}</Link>
            </div>
          </nav>
        </header>
        <main id="main" className="site-width main-content">{children}</main>
        <footer className="site-width footer">
          <Link href={homePath(code)}>{copy.brand}</Link><p>{copy.tagline}</p>
        </footer>
      </body>
    </html>
  )
}
