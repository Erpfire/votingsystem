import { deskCopy } from '@voting/i18n'
import type { Alternate } from '@/lib/localization'

export function LanguageLinks({ links, locale }: { links: Alternate[]; locale: string }) {
  if (links.length < 2) return null
  return <nav className="language-links" aria-label={deskCopy(locale).languages}>
    {links.map(({ code, href, name }) => <a key={code} href={href} hrefLang={code} lang={code}
      aria-current={code === locale ? 'page' : undefined}>{name}</a>)}
  </nav>
}
