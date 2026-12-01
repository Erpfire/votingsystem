import { fileURLToPath } from 'node:url'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { createDatabase } from './index'

const { db, pool } = createDatabase()
try {
  await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle/', import.meta.url)) })
  console.log('Database migrations applied')
} finally {
  await pool.end()
}
