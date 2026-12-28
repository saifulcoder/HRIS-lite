import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

export { schema }

type PostgresClient = ReturnType<typeof postgres>
export type Database = ReturnType<typeof drizzle<typeof schema>>

let _client: PostgresClient | null = null
let _db: Database | null = null

export function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim())
}

export function requireDb(): Database {
  if (!hasDatabaseUrl()) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Database belum dikonfigurasi. Isi DATABASE_URL (Neon Postgres) di .env lalu jalankan npm run db:push && npm run db:seed.',
    })
  }
  return getDb()
}

export function getDb(): Database {
  const connectionString = process.env.DATABASE_URL?.trim()
  if (!connectionString) {
    throw new Error('DATABASE_URL belum dikonfigurasi di environment variables.')
  }

  if (!_db) {
    // prepare: false ensures compatibility with both Neon transaction pooler (Vercel)
    // and direct PostgreSQL connections (VPS).
    _client = postgres(connectionString, {
      max: 5,
      prepare: false,
      idle_timeout: 20,
      connect_timeout: 15,
    })
    _db = drizzle(_client, { schema })
  }

  return _db
}

export async function closeDb(): Promise<void> {
  if (_client) {
    await _client.end()
    _client = null
    _db = null
  }
}
