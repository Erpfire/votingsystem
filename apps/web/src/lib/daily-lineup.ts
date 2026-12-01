import { pollIsOpen, publicComparisons, votedMatchups, type PublicComparison } from '@voting/database'
import { getCurrentAccount } from './auth'
import { getDatabase } from './database'
import type { DeskLocale } from './localization'
import { voterHash } from './voter-session'

function dailyOrder(matches: PublicComparison[], now: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now)
  const date = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]))
  const day = Date.UTC(date.year, date.month - 1, date.day) / 86_400_000
  const open = matches.filter((match) => !match.isFeatured && pollIsOpen(match, now))
  if (!open.length) return []
  const start = day % open.length
  return [...open.slice(start), ...open.slice(0, start)].slice(0, 3)
}

export async function dailyLineup(locale: DeskLocale, catalogPromise?: Promise<PublicComparison[]>) {
  const db = getDatabase()
  const [catalog, account, visitorHash] = await Promise.all([
    catalogPromise ?? publicComparisons(db, locale.langIds), getCurrentAccount(), voterHash(),
  ])
  const matches = dailyOrder(catalog, new Date())
  const recorded = await votedMatchups(db, matches.map(({ id }) => id), { userId: account?.id, visitorHash })
  const picks = new Set(recorded.map(({ comparisonId }) => comparisonId))
  return matches.map((match) => ({ match, voted: picks.has(match.id) }))
}

export type DailyLineup = Awaited<ReturnType<typeof dailyLineup>>
