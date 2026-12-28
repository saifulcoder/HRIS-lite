import { sql } from 'drizzle-orm'
import type { ZonaWaktuCode } from '../../shared/utils/timezone'
import { getDb, hasDatabaseUrl } from '../database'
import { getAppSettings } from '../utils/settings'
import { getServerDateTimeInfo } from '../utils/time'

export default defineEventHandler(async () => {
  let dbStatus: 'connected' | 'not_configured' | 'error' = 'not_configured'
  let zonaWaktu: ZonaWaktuCode = 'WIB'

  if (hasDatabaseUrl()) {
    try {
      const db = getDb()
      await db.execute(sql`SELECT 1`)
      dbStatus = 'connected'
      zonaWaktu = (await getAppSettings(db)).zona_waktu
    }
    catch (error) {
      console.error('Health check DB error:', error)
      dbStatus = 'error'
    }
  }

  const info = getServerDateTimeInfo(zonaWaktu)

  return {
    status: 'ok',
    zonaWaktu: info.zonaWaktu,
    timeZone: info.timeZone,
    date: info.date,
    time: info.time,
    dateWib: info.date,
    timeWib: info.time,
    db: dbStatus,
  }
})
