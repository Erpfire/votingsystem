import { asc, eq, sql } from 'drizzle-orm'
import type { Database } from './index'
import { reconciliationAlerts } from './schema'

export function activeReconciliationAlerts(db: Database) {
  return db.select().from(reconciliationAlerts).where(eq(reconciliationAlerts.resolved, false))
    .orderBy(asc(reconciliationAlerts.createdAt)).limit(300)
}

export function reconcileVotes(db: Database) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('voting-reconcile'))`)
    await tx.execute(sql`
      CREATE TEMP TABLE vote_reconciliation_results ON COMMIT DROP AS
      WITH online AS (
        SELECT comparison_id, contestant_id, count(*) AS votes FROM votes GROUP BY comparison_id, contestant_id
      ), offline AS (
        SELECT comparison_id, contestant_id, sum(published_votes) AS votes FROM vote_batches GROUP BY comparison_id, contestant_id
      ), all_pairs AS (
        SELECT comparison_id, contestant_id FROM online
        UNION SELECT comparison_id, contestant_id FROM offline
        UNION SELECT comparison_id, contestant_id FROM vote_aggregates
      ), compared AS (
        SELECT p.comparison_id, p.contestant_id,
          COALESCE(o.votes, 0) AS expected_online, COALESCE(a.online_votes, 0) AS actual_online,
          COALESCE(f.votes, 0) AS expected_offline, COALESCE(a.published_offline_votes, 0) AS actual_offline
        FROM all_pairs p
        LEFT JOIN online o USING (comparison_id, contestant_id)
        LEFT JOIN offline f USING (comparison_id, contestant_id)
        LEFT JOIN vote_aggregates a USING (comparison_id, contestant_id)
      )
      SELECT * FROM compared WHERE expected_online <> actual_online OR expected_offline <> actual_offline;
    `)
    await tx.execute(sql`
      UPDATE reconciliation_alerts a SET resolved = true
      WHERE NOT a.resolved AND NOT EXISTS (
        SELECT 1 FROM vote_reconciliation_results r
        WHERE r.comparison_id = a.comparison_id AND r.contestant_id = a.contestant_id
      );
    `)
    await tx.execute(sql`
      UPDATE reconciliation_alerts a SET expected_online = r.expected_online, actual_online = r.actual_online,
        expected_offline = r.expected_offline, actual_offline = r.actual_offline
      FROM vote_reconciliation_results r
      WHERE NOT a.resolved AND r.comparison_id = a.comparison_id AND r.contestant_id = a.contestant_id;
    `)
    const inserted = await tx.execute(sql`
      INSERT INTO reconciliation_alerts (comparison_id, contestant_id, expected_online, actual_online, expected_offline, actual_offline)
      SELECT r.* FROM vote_reconciliation_results r WHERE NOT EXISTS (
        SELECT 1 FROM reconciliation_alerts a
        WHERE NOT a.resolved AND r.comparison_id = a.comparison_id AND r.contestant_id = a.contestant_id
      );
    `)
    return inserted.rowCount ?? 0
  })
}
