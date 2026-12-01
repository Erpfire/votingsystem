'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'

type Comment = { id: string; name: string; body: string; parentId: string | null; contestantId: string | null; createdAt: string }

export function Discussion({ comparisonId, initial, signedIn, candidates }: {
  comparisonId: string; initial: Comment[]; signedIn: boolean; candidates: { id: string; name: string }[];
}) {
  const endpoint = '/api/v1/comparisons/' + comparisonId + '/comments'
  const [comments, setComments] = useState(initial)
  const [reply, setReply] = useState<Comment | null>(null)
  const [report, setReport] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [failure, setFailure] = useState(false)
  const [pending, setPending] = useState(false)

  async function request(url: string, data: object) {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error ?? 'The request failed.')
    return result
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const input = new FormData(form)
    setPending(true)
    setFailure(false)
    setMessage('')
    try {
      const result = await request(endpoint, { body: input.get('body'), parentId: reply?.id,
        contestantId: input.get('contestant') || undefined })
      form.reset()
      setReply(null)
      if (result.status === 'PENDING_REVIEW') setMessage('Your comment was sent for moderation.')
      else {
        const refreshed = await fetch(endpoint, { cache: 'no-store' })
        if (refreshed.ok) setComments(await refreshed.json())
        setMessage('Comment posted.')
      }
    } catch (error) {
      setFailure(true)
      setMessage(error instanceof Error ? error.message : 'Could not post a comment.')
    } finally {
      setPending(false)
    }
  }

  async function sendReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = new FormData(event.currentTarget)
    try {
      await request('/api/v1/comments/' + report + '/report', { reason: input.get('reason') })
      setReport(null)
      setFailure(false)
      setMessage('Report sent to moderators.')
    } catch (error) {
      setFailure(true)
      setMessage(error instanceof Error ? error.message : 'Could not send the report.')
    }
  }

  function render(item: Comment) {
    const candidate = candidates.find(({ id }) => id === item.contestantId)
    return <article className="comment" key={item.id}>
      <header><strong>{item.name}</strong>{candidate && <span>Supports {candidate.name}</span>}</header>
      <p>{item.body}</p>
      <div className="comment-actions">
        {signedIn && !item.parentId && <button type="button" className="text-link" onClick={() => setReply(item)}>Reply</button>}
        <button type="button" className="text-link" onClick={() => setReport(item.id)}>Report</button>
      </div>
      {report === item.id && <form className="account-form" onSubmit={sendReport}>
        <label>Reason for reporting<textarea name="reason" minLength={3} maxLength={500} required /></label>
        <button className="button" type="submit">Send report</button>
      </form>}
    </article>
  }

  const visible = new Set(comments.map(({ id }) => id))
  return <section className="discussion" aria-labelledby="discussion-title">
    <h2 id="discussion-title">Join the discussion</h2>
    {signedIn ? <form className="account-form" onSubmit={submit}>
      {reply && <p>Replying to {reply.name} <button className="text-link" type="button" onClick={() => setReply(null)}>Cancel reply</button></p>}
      <label>{reply ? 'Your reply' : 'Your comment'}<textarea name="body" minLength={3} maxLength={2000} rows={3} required /></label>
      <label>Candidate (optional)<select name="contestant"><option value="">None</option>
        {candidates.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <button type="submit" className="button button-primary" disabled={pending}>{reply ? 'Post reply' : 'Post comment'}</button>
    </form> : <Link className="button" href="/sign-in">Sign in to comment</Link>}
    {message && <p role={failure ? 'alert' : 'status'} className={failure ? 'form-error' : 'form-success'}>{message}</p>}
    {comments.length === 0 && <p className="comment-empty">Be the first to comment.</p>}
    {comments.filter(({ parentId }) => !parentId || !visible.has(parentId)).map((comment) =>
      <div className="comment-thread" key={comment.id}>
        {render(comment)}
        {comments.filter(({ parentId }) => parentId === comment.id).map((replyItem) => <div className="comment-reply" key={replyItem.id}>{render(replyItem)}</div>)}
      </div>)}
  </section>
}
