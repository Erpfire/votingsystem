import Link from 'next/link'
import { redirect } from 'next/navigation'
import { LanguageEditor } from '@/components/language-editor'
import { getCurrentAccount } from '@/lib/auth'
import { languageAdmin } from '@/lib/admin-languages'
import { localeDirectory } from '@/lib/localization'

export default async function Languages() {
  if (!await getCurrentAccount()) redirect('/sign-in')
  if (!await languageAdmin()) redirect('/account?admin=denied')
  const languages = await localeDirectory()
  return <section>
    <h1>Languages</h1>
    <nav className="admin-nav" aria-label="Languages management">
      <Link href="/admin" className="button">Admin</Link><Link href="/admin/translations" className="button">Translations</Link>
    </nav>
    <div className="context-grid">
      <LanguageEditor />
      {languages.map((language) => <LanguageEditor key={language.id + language.updatedAt.getTime()} language={language} />)}
    </div>
  </section>
}
