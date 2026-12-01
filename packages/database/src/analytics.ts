import { and, asc, eq, sql } from 'drizzle-orm'
import type { Database } from './index'
import { comparisonPageViews, languages } from './schema'
import { votingInfo } from './online-voting'

export async function trackComparisonView(db: Database, comparisonId: string, locale: string, now = new Date()) {
  const [comparison, language] = await Promise.all([
    votingInfo(db, comparisonId),
    db.query.languages.findFirst({ columns: { id: true },
      where: and(eq(languages.code, locale), eq(languages.isEnabled, true)) }),
  ])
  if (!comparison || !language) return false
  const viewDate = now.toISOString().slice(0, 10)
  await db.insert(comparisonPageViews).values({ comparisonId, languageId: language.id, viewDate, viewCount: 1n })
    .onConflictDoUpdate({
      target: [comparisonPageViews.comparisonId, comparisonPageViews.languageId, comparisonPageViews.viewDate],
      set: { viewCount: sql`${comparisonPageViews.viewCount} + 1` },
    })
  return true
}

export async function adminOverview(db: Database) {
  const { rows } = await db.execute<{
    online: string; collected: string; total: string; active_batches: number; alerts: number; pending_comments: number
  }>(sql`
    SELECT
      coalesce(sum(online_votes), 0)::text AS online,
      coalesce(sum(published_offline_votes), 0)::text AS collected,
      coalesce(sum(total_votes), 0)::text AS total,
      (select count(*)::int from vote_batches where status in ('ACTIVE', 'PAUSED')) AS active_batches,
      (select count(*)::int from reconciliation_alerts where not resolved) AS alerts,
      (select count(*)::int from comments where status = 'PENDING_REVIEW') AS pending_comments
    FROM vote_aggregates;
  `)
  return rows[0]
}

export async function adminAnalytics(db: Database, days: number) {
  const past = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10)
  const timeline = await db.select({
    date: comparisonPageViews.viewDate,
    visits: sql<string>`sum(${comparisonPageViews.viewCount})::text`,
  }).from(comparisonPageViews).where(sql`${comparisonPageViews.viewDate} >= ${past}::date`)
    .groupBy(comparisonPageViews.viewDate).orderBy(asc(comparisonPageViews.viewDate))
  const locales = await db.select({
    code: languages.code, locale: languages.name, visits: sql<string>`sum(${comparisonPageViews.viewCount})::text`,
  }).from(comparisonPageViews).innerJoin(languages, eq(languages.id, comparisonPageViews.languageId))
    .where(sql`${comparisonPageViews.viewDate} >= ${past}::date`)
    .groupBy(languages.code, languages.name).orderBy(sql`sum(${comparisonPageViews.viewCount}) desc`)
  const matches = await db.select({
    id: comparisonPageViews.comparisonId, visits: sql<string>`sum(${comparisonPageViews.viewCount})::text`,
  }).from(comparisonPageViews).where(sql`${comparisonPageViews.viewDate} >= ${past}::date`)
    .groupBy(comparisonPageViews.comparisonId).orderBy(sql`sum(${comparisonPageViews.viewCount}) desc`).limit(12)
  return { days, timeline, locales, matches }
}
