'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { PublicComparison, PublicVoteResults } from '@voting/database'
import { deskCopy } from '@voting/i18n'
import type { CaptchaChallenge } from '@/lib/vote-captcha'
import { PollBoard } from './poll-board'
import { StateResults } from './state-results'
import { useLiveResults } from './use-live-results'
import { TurnstileCheck } from './turnstile-check'
import { ShareMatchup } from './share-matchup'

type StateOption = { code: string; name: string }
type Choice = { contestantId: string; stateCode: string }
type Session = { signedIn: boolean; defaultStateCode: string | null; prior: Choice | null; captcha: CaptchaChallenge | null }

const localStateKey = 'voting-desk-state'
const oneVote = new Set(['ONE_PER_SESSION', 'ONE_PER_ACCOUNT', 'CAPTCHA_GUEST'])

async function responseValue(url: string, method: string, body: object) {
  const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error ?? 'The vote could not be processed.')
  return result
}

export function VotingPanel({ match, locale, states, initialResults, initialChoice, defaultState, signedIn, status: initialStatus, details, friendPick, realtimeEndpoint }: {
  match: PublicComparison; locale: string; states: StateOption[]; initialResults: PublicVoteResults;
  initialChoice: Choice | null; defaultState?: string | null; signedIn: boolean;
  status: 'open' | 'closed' | 'scheduled' | 'paused'; details?: boolean; friendPick?: string; realtimeEndpoint?: string;
}) {
  const copy = deskCopy(locale)
  const dialog = useRef<HTMLDialogElement>(null)
  const hint = useRef<HTMLButtonElement>(null)
  const submission = useRef<{ key: string; contestant: string; state: string } | null>(null)
  const sending = useRef(false)
  const starting = useRef(false)
  const { results, applyResults, connected } = useLiveResults(initialResults, realtimeEndpoint)
  const status = results.votingStatus === 'CLOSED' ? 'closed' : initialStatus
  const [recorded, setRecorded] = useState(initialChoice)
  const [state, setState] = useState(defaultState ?? initialChoice?.stateCode ?? '')
  const [forceState, setForceState] = useState(false)
  const [candidate, setCandidate] = useState('')
  const [challenge, setChallenge] = useState<CaptchaChallenge | null>(null)
  const [token, setToken] = useState('')
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const [receipt, setReceipt] = useState(false)
  const [error, setError] = useState('')
  const [sendingState, setSendingState] = useState(false)

  useEffect(() => {
    if (!defaultState && !initialChoice) {
      try { setState(window.localStorage.getItem(localStateKey) ?? '') } catch {}
    }
  }, [defaultState, initialChoice])

  useEffect(() => {
    if (candidate && !dialog.current?.open) dialog.current?.showModal()
  }, [candidate])

  async function startSession(): Promise<Session> {
    return responseValue('/api/v1/voter-session', 'POST', { comparisonId: match.id })
  }

  async function submitVote(contestant: string, nextState: string, captchaToken?: string, remember?: boolean) {
    if (sending.current) return
    sending.current = true
    setSendingState(true)
    setError('')
    try {
      const current = submission.current
      const key = current?.contestant === contestant && current.state === nextState ? current.key : crypto.randomUUID()
      submission.current = { key, contestant, state: nextState }
      const result = await responseValue('/api/v1/comparisons/' + match.id + '/votes', 'POST', {
        contestantId: contestant, stateCode: nextState, idempotencyKey: key, captchaToken,
      }) as PublicVoteResults
      applyResults(result)
      setRecorded({ contestantId: contestant, stateCode: nextState })
      setReceipt(true)
      submission.current = null
      setForceState(false)
      try { window.localStorage.setItem(localStateKey, nextState) } catch {}
      dialog.current?.close()
      setCandidate('')
      hint.current?.focus()
      if (remember) {
        try { await responseValue('/api/v1/profile', 'PATCH', { defaultStateCode: nextState }) }
        catch { setError(locale === 'hi' ? 'पसंदीदा राज्य सहेजा नहीं गया।' : 'Your preferred state could not be saved.') }
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : copy.retry)
      if (captchaToken && dialog.current?.open) {
        try { setChallenge((await startSession()).captcha) } catch {}
        setToken('')
        setAnswer('')
      }
    } finally {
      sending.current = false
      setSendingState(false)
    }
  }

  async function choose(contestant: string) {
    if (starting.current || sending.current) return
    starting.current = true
    setLoading(true)
    setError('')
    try {
      const session = await startSession()
      if (session.prior && oneVote.has(match.votingPolicy)) {
        setRecorded(session.prior)
        return
      }
      const preferred = session.defaultStateCode ?? state
      if (session.signedIn && session.defaultStateCode && !forceState &&
        states.some(({ code }) => code === session.defaultStateCode)) {
        await submitVote(contestant, session.defaultStateCode)
        return
      }
      setState(states.some(({ code }) => code === preferred) ? preferred : '')
      setChallenge(session.captcha)
      setToken('')
      setAnswer('')
      setCandidate(contestant)
    } catch {
      setError(copy.sessionFailure)
    } finally {
      setLoading(false)
      starting.current = false
    }
  }

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!state || !candidate) return
    if (challenge?.mode === 'unavailable' || (challenge?.mode === 'turnstile' && !token)) {
      setError(copy.voterCheckPending)
      return
    }
    const captchaToken = challenge?.mode === 'local' ? challenge.challenge + '.' + answer : token || undefined
    void submitVote(candidate, state, captchaToken, new FormData(event.currentTarget).has('remember'))
  }

  const locked = Boolean(recorded && oneVote.has(match.votingPolicy))
  const requiresRegistration = match.votingPolicy === 'ONE_PER_ACCOUNT' && !signedIn
  const votesByCandidate = new Map(results.contestants.map(({ contestantId, totalVotes }) => [contestantId, totalVotes]))
  const displayed = { ...match, candidates: match.candidates.map((entry) => ({
    ...entry, totalVotes: BigInt(votesByCandidate.get(entry.id) ?? '0'),
  })) }
  const visibleChoice = match.candidates.find(({ id }) => id === recorded?.contestantId)
  const selected = match.candidates.find(({ id }) => id === candidate)
  const voteLabel = (name: string) => locale === 'hi' ? name + ' को मत दें' : copy.voteFor + ' ' + name

  return <>
    <PollBoard match={displayed} locale={locale} copy={copy} picked={recorded?.contestantId}
      friendPick={friendPick} friendLabel={copy.friendPick}
      candidateAction={(entry) => {
        if (recorded?.contestantId === entry.id && locked) return <span className="candidate-pick">{copy.pick}</span>
        if (status !== 'open' || locked || requiresRegistration) return null
        return <button className="button candidate-action" type="button" disabled={loading || sendingState}
          onClick={() => { void choose(entry.id) }}>{voteLabel(entry.name)}</button>
      }}
      action={<div className="board-notice vote-announcement">
        {status === 'open' ? <span className="open-indicator"><i />{copy.open}</span> : <span>{copy[status]}</span>}
        {connected && <span className="live-indicator">{copy.liveResults}</span>}
        {requiresRegistration && status === 'open' && <Link className="button" href="/sign-in">{copy.signInVote}</Link>}
        {signedIn && defaultState && !locked && status === 'open' && <button type="button" className="text-link"
          onClick={() => setForceState(true)} aria-pressed={forceState}>{copy.changeState}</button>}
        {receipt && <span role="status" className="form-success">{copy.recorded}</span>}
        {error && !candidate && <span role="alert" className="form-error">{error}</span>}
        <button type="button" ref={hint} className="sr-only" tabIndex={-1}>{copy.overview}</button>
      </div>}
    />
    {visibleChoice && <ShareMatchup title={match.title} label={copy.sharePick} copied={copy.copied} pick={visibleChoice.id} />}
    {details && <StateResults candidates={match.candidates} results={results} locale={locale} />}
    <dialog ref={dialog} className="vote-dialog" aria-labelledby={'vote-title-' + match.id}
      onClose={() => { setCandidate(''); setError('') }}>
      {candidate && <>
        <h2 id={'vote-title-' + match.id}>{selected ? voteLabel(selected.name) : copy.castVote}</h2>
        <form className="account-form" onSubmit={confirm}>
          <label>{copy.state}
            <select value={state} onChange={(event) => setState(event.target.value)} required>
              <option value="">{copy.chooseState}</option>
              {states.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </select>
          </label>
          {signedIn && <label className="vote-remember"><input type="checkbox" name="remember" defaultChecked />{copy.keepState}</label>}
          {challenge?.mode === 'local' && <label><span>{copy.voterCheck} · <b>{challenge.prompt}</b></span>
            <input aria-label={copy.voterCheck} inputMode="numeric" pattern="[0-9]{1,2}" maxLength={2} value={answer}
              onChange={(event) => setAnswer(event.target.value)} required />
          </label>}
          {challenge?.mode === 'turnstile' && <TurnstileCheck siteKey={challenge.siteKey} comparisonId={match.id} setToken={setToken} />}
          {challenge?.mode === 'unavailable' && <p>{copy.captchaUnavailable}</p>}
          {error && <p role="alert" className="form-error">{error}</p>}
          <div className="admin-actions">
            <button className="button button-primary" type="submit" disabled={sendingState || challenge?.mode === 'unavailable'}>
              {sendingState ? copy.pending : copy.castVote}
            </button>
            <button className="button" type="button" disabled={sendingState} onClick={() => dialog.current?.close()}>{copy.cancel}</button>
          </div>
        </form>
      </>}
    </dialog>
  </>
}
