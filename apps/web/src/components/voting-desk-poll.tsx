import { pollIsOpen, selectStates, visitorVote, voteProfile, type PublicComparison } from '@voting/database'
import { getCurrentAccount } from '@/lib/auth'
import { getDatabase } from '@/lib/database'
import { realtimeUrl } from '@/lib/realtime'
import { publicResults } from '@/lib/public-votes'
import { voterHash } from '@/lib/voter-session'
import { VotingPanel } from './voting-panel'

export async function VotingDeskPoll({ match, locale, details, friendPick }: {
  match: PublicComparison; locale: string; details?: boolean; friendPick?: string
}) {
  const db = getDatabase()
  const [account, visitorHash, states, results] = await Promise.all([
    getCurrentAccount(), voterHash(), selectStates(db), publicResults(match.id),
  ])
  const actor = { userId: account?.id, visitorHash }
  const [profile, prior] = await Promise.all([
    account ? voteProfile(db, account.id) : undefined,
    visitorVote(db, match.id, actor),
  ])
  const now = new Date()
  const status = pollIsOpen(match, now) ? 'open' : match.votingStatus === 'PAUSED' ? 'paused'
    : match.votingStatus === 'SCHEDULED' || match.votingStartsAt > now ? 'scheduled' : 'closed'

  return <VotingPanel key={match.id} match={match} locale={locale} states={states} initialResults={results} initialChoice={prior}
    realtimeEndpoint={realtimeUrl()} defaultState={profile?.defaultStateCode} signedIn={Boolean(account)} status={status} details={details} friendPick={friendPick} />
}
