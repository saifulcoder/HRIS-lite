import { sql } from 'drizzle-orm'
import { getDb, hasDatabaseUrl } from '../database'
import { getJakartaDateTimeInfo } from '../utils/time'

export default defineEventHandler(async () => {
  const { dateWib, timeWib } = getJakartaDateTimeInfo()

  let dbStatus: 'connected' | 'not_configured' | 'error' = 'not_configured'

  if (hasDatabaseUrl()) {
    try {
      const db = getDb()
      await db.execute(sql`SELECT 1`)
      dbStatus = 'connected'
    }
    catch (error) {
      console.error('Health check DB error:', error)
      dbStatus = 'error'
    }
  }

  return {
    status: 'ok',
    dateWib,
    timeWib,
    db: dbStatus,
  }
})
