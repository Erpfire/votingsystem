import Link from 'next/link'
import { redirect } from 'next/navigation'
import { moderationQueue } from '@voting/database'
import { ManagementAction } from '@/components/management-action'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase } from '@/lib/database'
import { moderator } from '@/lib/moderation'

const filters = ['pending', 'reported', 'recent'] as const

export default async function Moderation({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  if (!await getCurrentAccount()) redirect('/sign-in')
  if (!await moderator()) redirect('/account?admin=denied')
  const filter = (await searchParams).filter
  const list = filters.find((item) => item === filter) ?? 'pending'
  const comments = await moderationQueue(getDatabase(), list)
  return <section>
    <h1>Discussion moderation</h1>
    <nav className="admin-nav" aria-label="Moderation">
      <Link className="button" href="/admin">Admin</Link>
      {filters.map((filter) => <Link className="button" key={filter} href={'?filter=' + filter}
        aria-current={filter === list ? 'page' : undefined}>{filter}</Link>)}
    </nav>
    {!comments.length && <p>No comments in this view.</p>}
    <ul className="context-grid">
      {comments.map((comment) => <li className="context-card" key={comment.id}>
        <h2>{comment.author}</h2><p>{comment.body}</p><p>{comment.status} · {comment.reports} reports</p>
        <ManagementAction endpoint={'/api/v1/admin/moderation/comments/' + comment.id + '/action'} method="POST"
          field="action" note="reason"
          labels={[['approve', 'Approve'], ['hide', 'Hide'], ['delete', 'Delete'], ...(comment.authorRole === 'USER'
            ? [['suspend_user', 'Suspend account'] as [string, string]] : [])]} />
      </li>)}
    </ul>
  </section>
}
