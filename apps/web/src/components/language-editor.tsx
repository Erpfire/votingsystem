'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { ContentKind, LanguageRecord } from '@voting/database'

async function send(url: string, method: string, value: unknown) {
  const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) })
  const output = await response.json()
  if (!response.ok) throw new Error(output.error ?? 'Could not save.')
}

export function LanguageEditor({ language }: { language?: LanguageRecord }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setPending(true)
    setError('')
    setSaved(false)
    try {
      await send('/api/v1/admin/languages' + (language ? '/' + language.id : ''), language ? 'PATCH' : 'POST', {
        code: data.get('code'), name: data.get('name'), nativeName: data.get('nativeName'),
        direction: data.get('direction'), sortOrder: Number(data.get('sortOrder')), isDefault: data.has('isDefault'),
        isFallback: data.has('isFallback'), isEnabled: data.has('isEnabled'),
      })
      if (!language) form.reset()
      setSaved(true)
      router.refresh()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not save language.')
    } finally {
      setPending(false)
    }
  }
  return <form className="admin-form admin-editor" onSubmit={save}>
    <h2>{language ? language.nativeName : 'Add a language'}</h2>
    <label>Language tag<input name="code" defaultValue={language?.code} readOnly={Boolean(language)} required placeholder="en" /></label>
    <label>Language name<input name="name" defaultValue={language?.name} required /></label>
    <label>Native name<input name="nativeName" defaultValue={language?.nativeName} required /></label>
    <label>Direction<select name="direction" defaultValue={language?.direction ?? 'ltr'}>
      <option value="ltr">Left to right</option><option value="rtl">Right to left</option>
    </select></label>
    <label>Sort order<input type="number" name="sortOrder" min={0} defaultValue={language?.sortOrder ?? 0} /></label>
    <label className="checkbox"><input name="isEnabled" type="checkbox" defaultChecked={language?.isEnabled} />Enabled</label>
    <label className="checkbox"><input name="isDefault" type="checkbox" defaultChecked={language?.isDefault} />Default</label>
    <label className="checkbox"><input name="isFallback" type="checkbox" defaultChecked={language?.isFallback} />Fallback</label>
    {error && <p className="form-error" role="alert">{error}</p>}{saved && <p className="form-success" role="status">Saved.</p>}
    <button type="submit" className="button button-primary" disabled={pending}>Save language</button>
  </form>
}

export function TranslationEditor({ kind, id, languageId, values }: {
  kind: ContentKind; id: string; languageId: string;
  values?: { name?: string; title?: string; slug?: string; introduction?: string; description?: string | null;
    sections?: unknown[]; seoTitle?: string | null; seoDescription?: string | null };
}) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    setSaved(false)
    try {
      const fields: Record<string, unknown> = Object.fromEntries(form)
      if (kind === 'contestants') fields.sections = JSON.parse(String(fields.sections || '[]'))
      await send('/api/v1/admin/translations', 'PUT', { address: { kind, entityId: id, languageId }, fields })
      setSaved(true)
      router.refresh()
    } catch (problem) {
      setError(problem instanceof SyntaxError ? 'Enter valid sections JSON.' :
        problem instanceof Error ? problem.message : 'Could not save translation.')
    } finally {
      setPending(false)
    }
  }

  return <form className="admin-form admin-editor" onSubmit={save}>
    <h2>{values ? 'Edit translation' : 'Add translation'}</h2>
    {kind === 'comparisons'
      ? <label>Title<input name="title" defaultValue={values?.title} required /></label>
      : <label>Name<input name="name" defaultValue={values?.name} required /></label>}
    {kind !== 'contestants' && <label>Localized slug<input name="slug" defaultValue={values?.slug} required /></label>}
    {kind === 'contestants' && <label>Introduction<textarea name="introduction" defaultValue={values?.introduction} required /></label>}
    <label>Description<textarea name="description" defaultValue={values?.description ?? ''} required={kind !== 'categories'} /></label>
    {kind === 'contestants' && <label>Sections (JSON)<textarea name="sections" defaultValue={JSON.stringify(values?.sections ?? [], null, 2)} /></label>}
    <label>SEO title<input name="seoTitle" defaultValue={values?.seoTitle ?? ''} /></label>
    <label>SEO description<textarea name="seoDescription" defaultValue={values?.seoDescription ?? ''} /></label>
    {error && <p className="form-error" role="alert">{error}</p>}{saved && <p className="form-success" role="status">Saved.</p>}
    <button type="submit" className="button button-primary" disabled={pending}>Save translation</button>
  </form>
}
