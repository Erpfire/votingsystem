'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent, type ReactNode } from 'react'
import type { ContentKind } from '@voting/database'

type Status = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
type Reference = { id: string; name: string }
type RecordInput = {
  id?: string; status?: Status; name?: string; slug?: string; description?: string; parentId?: string | null;
  sortOrder?: number; imageUrl?: string | null; introduction?: string; accentColor?: string | null;
  stats?: unknown[]; sections?: unknown[]; title?: string; categoryId?: string; contestantIds?: string[];
  votingStartsAt?: string; votingEndsAt?: string; votingStatus?: string; votingPolicy?: string;
  votingPolicyConfig?: { intervalSeconds?: number; maxVotes?: number; windowSeconds?: number };
  isFeatured?: boolean; prizePoolEnabled?: boolean;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label>{label}{children}</label>
}

async function jsonRequest(url: string, method: string, body?: unknown) {
  const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Could not save the record.')
  return result
}

async function uploadImage(file: File) {
  const upload = await jsonRequest('/api/v1/admin/uploads/presign', 'POST', { contentType: file.type, size: file.size })
  const result = await fetch(upload.url, { method: 'PUT', headers: { 'Content-Type': upload.contentType }, body: file })
  if (!result.ok) throw new Error('The image could not be uploaded. Choose it again and retry.')
  return upload.key
}

const shownDate = (iso?: string) => iso?.slice(0, 16) ?? ''
const policies = {
  ONE_PER_SESSION: 'One per browser session', ONE_PER_ACCOUNT: 'One per account',
  ONE_PER_INTERVAL: 'One per interval', RATE_LIMITED: 'Rate limited',
  CAPTCHA_GUEST: 'Guest CAPTCHA',
}

export function ContentEditor({ kind, record, categories, contestants }: {
  kind: ContentKind; record: RecordInput; categories: Reference[]; contestants: Reference[]
}) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [saved, setSaved] = useState(false)
  const [pendingUpload, setPendingUpload] = useState<string>()
  const label = kind === 'categories' ? 'category' : kind === 'contestants' ? 'contestant' : 'matchup'
  const endpoint = '/api/v1/admin/' + kind + (record.id ? '/' + record.id : '')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaved(false)
    setMessage('')
    setPending(true)
    const data = new FormData(event.currentTarget)
    const text = (key: string) => String(data.get(key) ?? '')
    const optional = (key: string) => text(key) ? Number(text(key)) : undefined
    const input: Record<string, unknown> = { status: text('status'), description: text('description') }
    try {
      if (kind === 'categories') {
        Object.assign(input, { name: text('name'), slug: text('slug'), parentId: text('parentId') || null,
          sortOrder: Number(text('sortOrder')) })
      } else if (kind === 'contestants') {
        Object.assign(input, { name: text('name'), introduction: text('introduction'),
          accentColor: text('accentColor') || null, stats: JSON.parse(text('stats') || '[]'),
          sections: JSON.parse(text('sections') || '[]') })
      } else {
        Object.assign(input, { title: text('title'), slug: text('slug'), categoryId: text('categoryId'),
          contestantIds: data.getAll('contestantIds'), votingStartsAt: text('votingStartsAt') + ':00Z',
          votingEndsAt: text('votingEndsAt') + ':00Z', votingStatus: text('votingStatus'),
          votingPolicy: text('votingPolicy'), isFeatured: data.has('isFeatured'), prizePoolEnabled: data.has('prizePoolEnabled'),
          votingPolicyConfig: { intervalSeconds: optional('intervalSeconds'), maxVotes: optional('maxVotes'),
            windowSeconds: optional('windowSeconds') } })
      }
      const file = data.get('image')
      if (file instanceof File && file.size > 0) {
        const key = pendingUpload ?? await uploadImage(file)
        setPendingUpload(key)
        input.uploadKey = key
      }
      const result = await jsonRequest(endpoint, record.id ? 'PATCH' : 'POST', input)
      setPendingUpload(undefined)
      setSaved(true)
      setMessage('Saved.')
      router.replace('/admin/' + kind + '?id=' + result.id)
      router.refresh()
    } catch (error) {
      setMessage(error instanceof SyntaxError ? 'Statistics and sections must use valid JSON.' :
        error instanceof Error ? error.message : 'Could not save the record.')
    } finally {
      setPending(false)
    }
  }

  async function archive() {
    if (!window.confirm('Archive this ' + label + '?')) return
    setPending(true)
    setSaved(false)
    setMessage('')
    try {
      await jsonRequest(endpoint, 'DELETE')
      router.replace('/admin/' + kind)
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not archive the record.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="admin-editor">
      <h2>{record.id ? 'Edit ' : 'Add '}{label}</h2>
      <form onSubmit={submit} className="admin-form">
        {kind === 'comparisons'
          ? <Field label="Title"><input name="title" defaultValue={record.title} required maxLength={180} /></Field>
          : <Field label="Name"><input name="name" defaultValue={record.name} required maxLength={180} /></Field>}
        {kind !== 'contestants' && <Field label="Slug"><input name="slug" defaultValue={record.slug} required maxLength={140} /></Field>}
        <Field label="Publication status">
          <select name="status" defaultValue={record.status ?? 'DRAFT'}>
            <option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option>
          </select>
        </Field>
        {kind === 'contestants' &&
          <Field label="Short introduction"><textarea name="introduction" defaultValue={record.introduction} required /></Field>}
        <Field label="Description"><textarea name="description" defaultValue={record.description} required={kind !== 'categories'} /></Field>
        {kind === 'categories' && <>
          <Field label="Parent category"><select name="parentId" defaultValue={record.parentId ?? ''}><option value="">None</option>
            {categories.filter(({ id }) => id !== record.id).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select></Field>
          <Field label="Sort order"><input name="sortOrder" type="number" min={0} defaultValue={record.sortOrder ?? 0} /></Field>
        </>}
        {kind !== 'comparisons' && <>
          {record.imageUrl && <img alt={'Current ' + label + ' image'} src={record.imageUrl} width={88} height={88} />}
          <Field label={kind === 'contestants' ? 'Contestant photo' : 'Category image'}><input type="file" name="image" accept="image/jpeg,image/png,image/webp" onChange={() => setPendingUpload(undefined)} /></Field>
        </>}
        {kind === 'contestants' && <>
          <Field label="Accent color (hex)"><input name="accentColor" defaultValue={record.accentColor ?? ''} placeholder="#b65216" /></Field>
          <Field label="Statistics (JSON)"><textarea name="stats" defaultValue={JSON.stringify(record.stats ?? [], null, 2)} /></Field>
          <p className="field-note">Each statistic uses key, label, value, and max.</p>
          <Field label="Profile sections (JSON)"><textarea name="sections" defaultValue={JSON.stringify(record.sections ?? [], null, 2)} /></Field>
          <p className="field-note">Each section uses key, title, and content.</p>
        </>}
        {kind === 'comparisons' && <>
          <Field label="Category"><select name="categoryId" defaultValue={record.categoryId ?? ''} required><option value="">Choose a category</option>
            {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select></Field>
          <fieldset><legend>Contestants (select at least two)</legend>
            {contestants.map(({ id, name }) => <label key={id}><input name="contestantIds" type="checkbox"
              value={id} defaultChecked={record.contestantIds?.includes(id)} />{name}</label>)}
          </fieldset>
          <Field label="Opens at (UTC)"><input name="votingStartsAt" type="datetime-local" defaultValue={shownDate(record.votingStartsAt)} required /></Field>
          <Field label="Closes at (UTC)"><input name="votingEndsAt" type="datetime-local" defaultValue={shownDate(record.votingEndsAt)} required /></Field>
          <Field label="Voting status"><select name="votingStatus" defaultValue={record.votingStatus ?? 'OPEN'}>
            <option value="OPEN">Open</option><option value="PAUSED">Paused</option><option value="CLOSED">Closed</option><option value="SCHEDULED">Scheduled</option>
          </select></Field>
          <Field label="Voting policy"><select name="votingPolicy" defaultValue={record.votingPolicy ?? 'ONE_PER_SESSION'}>
            {Object.entries(policies).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
          </select></Field>
          <Field label="Interval length (seconds)"><input type="number" min={60} name="intervalSeconds" defaultValue={record.votingPolicyConfig?.intervalSeconds} /></Field>
          <Field label="Maximum votes per window"><input type="number" min={1} name="maxVotes" defaultValue={record.votingPolicyConfig?.maxVotes} /></Field>
          <Field label="Window length (seconds)"><input type="number" min={60} name="windowSeconds" defaultValue={record.votingPolicyConfig?.windowSeconds} /></Field>
          <label className="checkbox"><input type="checkbox" name="isFeatured" defaultChecked={record.isFeatured} />Feature on homepage</label>
          <label className="checkbox"><input type="checkbox" name="prizePoolEnabled" defaultChecked={record.prizePoolEnabled ?? true} />Enable prize pool</label>
        </>}
        {message && <p role={saved ? 'status' : 'alert'} className={saved ? 'form-success' : 'form-error'}>{message}</p>}
        <div className="admin-actions">
          <button className="button button-primary" type="submit" disabled={pending}>{pending ? 'Working…' : 'Save ' + label}</button>
          {record.id && record.status !== 'ARCHIVED' &&
            <button className="button" type="button" disabled={pending} onClick={archive}>Archive</button>}
        </div>
      </form>
    </section>
  )
}
