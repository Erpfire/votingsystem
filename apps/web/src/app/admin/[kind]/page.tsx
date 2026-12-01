import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getCurrentAccount } from '@/lib/auth'
import { contentAdmin, kindInput, loadAdminContent } from '@/lib/admin-content'
import { ContentEditor } from '@/components/content-editor'

const sections = { categories: 'Categories', contestants: 'Contestants', comparisons: 'Matchups' }

export default async function ContentManagement({ params, searchParams }: {
  params: Promise<{ kind: string }>; searchParams: Promise<{ id?: string }>
}) {
  if (!await getCurrentAccount()) redirect('/sign-in')
  if (!await contentAdmin()) redirect('/account?admin=denied')
  const parsed = kindInput.safeParse((await params).kind)
  if (!parsed.success) notFound()
  const kind = parsed.data
  const { id } = await searchParams
  const content = await loadAdminContent()
  const selected = content[kind].find((item) => item.record.id === id)
  if (id && !selected) notFound()
  const { categories, contestants, membership } = content
  const record = selected ? {
    ...selected.record, ...selected.translation, id: selected.record.id,
    ...(kind === 'comparisons' ? {
      votingStartsAt: content.comparisons.find((item) => item.record.id === id)?.record.votingStartsAt.toISOString(),
      votingEndsAt: content.comparisons.find((item) => item.record.id === id)?.record.votingEndsAt.toISOString(),
      contestantIds: membership.filter((item) => item.comparisonId === id).map((item) => item.contestantId),
    } : {}),
  } : {}

  return (
    <section>
      <p className="section-label">Content management</p><h1>{sections[kind]}</h1>
      <nav className="admin-nav" aria-label="Content"><Link className="button" href="/admin">Admin</Link>
        {Object.entries(sections).map(([key, title]) => <Link className="button" key={key} href={'/admin/' + key}>{title}</Link>)}
      </nav>
      <div className="admin-columns">
        <div className="admin-content-list">
          <Link aria-current={id ? undefined : 'page'} href={'/admin/' + kind}>Add new</Link>
          {content[kind].map(({ record, translation }) => {
            const name = translation && ('name' in translation ? translation.name : translation.title)
            return <Link key={record.id} aria-current={id === record.id ? 'page' : undefined}
              href={'/admin/' + kind + '?id=' + record.id}>{name || 'Untitled'} · {record.status.toLowerCase()}</Link>
          })}
        </div>
        <ContentEditor key={kind + (id ?? 'new')} record={record as Parameters<typeof ContentEditor>[0]['record']} kind={kind}
          categories={categories.map(({ record, translation }) => ({ id: record.id, name: translation?.name ?? 'Untitled' }))}
          contestants={contestants.map(({ record, translation }) => ({ id: record.id, name: translation?.name ?? 'Untitled' }))} />
      </div>
    </section>
  )
}
