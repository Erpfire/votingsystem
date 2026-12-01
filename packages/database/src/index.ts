import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { databaseUrl } from '@voting/validation'
import * as schema from './schema'

export function createDatabase(connectionString = process.env.DATABASE_URL) {
  const pool = new pg.Pool({
    connectionString: databaseUrl.parse(connectionString),
    options: '-c timezone=UTC',
  })

  return { db: drizzle(pool, { schema }), pool }
}

export type Database = ReturnType<typeof createDatabase>['db']
export * from './accounts'
export * from './foundation'
export * from './schema'

export * from './content'

export * from './localization'

export * from './online-voting'

export * from './offline-voting'

export * from './reconciliation'

export * from './matchup-closing'

export * from './notification-email'

export * from './community'
export * from './profile'

export * from './analytics'
export * from './suggestions'
export * from './browser-reminders'
