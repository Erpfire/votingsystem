import { VotingError, readVoteResults } from '@voting/database'
import { getDatabase } from './database'

const errors: Record<VotingError['code'], [number, string]> = {
  NOT_FOUND: [404, 'Matchup not found.'],
  POLL_CLOSED: [409, 'Voting is closed for this matchup.'],
  INVALID_STATE: [400, 'Choose a valid Indian state or union territory.'],
  INVALID_CONTESTANT: [400, 'Choose a contestant in this matchup.'],
  SIGN_IN_REQUIRED: [401, 'Sign in to vote in this matchup.'],
  CAPTCHA_REQUIRED: [422, 'Complete the voter check and try again.'],
  ALREADY_VOTED: [409, 'You have already voted in this matchup.'],
  RATE_LIMITED: [429, 'You have reached the voting limit. Try again later.'],
  REQUEST_CONFLICT: [409, 'This vote request conflicts with an earlier vote.'],
  SESSION_REQUIRED: [401, 'Your voter session expired. Start again to vote.'],
}

export function votingError(error: unknown) {
  if (error instanceof VotingError) {
    const [status, message] = errors[error.code]
    return Response.json({ code: error.code, error: message }, { status })
  }
  console.error('Voting request failed', error instanceof Error ? error.name : 'Unknown error')
  return Response.json({ error: 'We could not process your request. Try again.' }, { status: 500 })
}

export function publicResults(id: string) {
  return getDatabase().transaction((tx) => readVoteResults(tx, id), { isolationLevel: 'repeatable read', accessMode: 'read only' })
}
