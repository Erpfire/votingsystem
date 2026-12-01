import Link from 'next/link'
import { redirect } from 'next/navigation'
import { contentIndex } from '@voting/database'
import { TranslationEditor } from '@/components/language-editor'
import { contentAdmin, kindInput } from '@/lib/admin-content'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase } from '@/lib/database'
import { getLocale, localeDirectory } from '@/lib/localization'

const directories = { categories: 'Categories', comparisons: 'Matchups', contestants: 'Contestants' }

export default async function Translations({ searchParams }: {
  searchParams: Promise<{ language?: string; kind?: string; id?: string }>
}) {
  if (!await getCurrentAccount()) redirect('/sign-in')
  if (!await contentAdmin()) redirect('/account?admin=denied')
  const selection = await searchParams
  const [languages, main] = await Promise.all([localeDirectory(), getLocale()])
  const language = languages.find(({ code }) => code === selection.language) ?? languages.find(({ id }) => id !== main!.id) ?? languages[0]
  const parsed = kindInput.safeParse(selection.kind)
  const kind = parsed.success ? parsed.data : 'comparisons'
  const db = getDatabase()
  const [original, translated] = await Promise.all([contentIndex(db, main!.id), contentIndex(db, language.id)])
  const target = translated[kind].find(({ record }) => record.id === selection.id)
  const basicQuery = '/admin/translations?language=' + encodeURIComponent(language.code) + '&kind=' + kind

  return <section>
    <h1>Translations</h1>
    <nav className="admin-nav" aria-label="Translation management">
      <Link className="button" href="/admin">Admin</Link><Link className="button" href="/admin/languages">Languages</Link>
    </nav>
    <form action="/admin/translations" className="admin-nav">
      <label>Language <select name="language" defaultValue={language.code}>
        {languages.map((item) => <option key={item.id} value={item.code}>{item.nativeName}</option>)}
      </select></label>
      <label>Content <select name="kind" defaultValue={kind}>
        {Object.entries(directories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <button type="submit" className="button">Show translations</button>
    </form>
    <div className="admin-columns">
      <div className="admin-content-list">
        {original[kind].map(({ record, translation }) => {
          const translatedRecord = translated[kind].find((item) => item.record.id === record.id)?.translation
          return <Link key={record.id} href={basicQuery + '&id=' + record.id}
            aria-current={record.id === selection.id ? 'page' : undefined}>
            {translation ? ('title' in translation ? translation.title : translation.name) : record.id}
            {' · '}{translatedRecord ? 'Translated' : 'Missing'}
          </Link>
        })}
      </div>
      {target ? <TranslationEditor key={language.id + target.record.id} values={target.translation ?? undefined}
        kind={kind} id={target.record.id} languageId={language.id} /> : <p>Choose a record to edit its translation.</p>}
    </div>
  </section>
}
