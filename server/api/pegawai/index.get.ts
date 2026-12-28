import { asc, desc, eq } from 'drizzle-orm'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { getLeaveUsageByEmployee } from '../../utils/leave'
import { getAppSettings } from '../../utils/settings'
import { getServerYear } from '../../utils/time'

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const db = requireDb()
  const settings = await getAppSettings(db)
  const year = getServerYear(settings.zona_waktu)

  const rows = user.role === 'pemilik'
    ? await db
        .select()
        .from(schema.pegawai)
        .orderBy(desc(schema.pegawai.aktif), asc(schema.pegawai.nama))
    : await db
        .select()
        .from(schema.pegawai)
        .where(eq(schema.pegawai.id, user.pegawaiId))

  const leaveMap = await getLeaveUsageByEmployee(
    db,
    year,
    user.role === 'pemilik' ? undefined : user.pegawaiId,
  )

  const items = rows.map((row) => {
    const usage = leaveMap.get(row.id) || { disetujui: 0, menunggu: 0 }
    return {
      ...row,
      gajiPokok: Number(row.gajiPokok),
      cutiTerpakai: usage.disetujui,
      cutiMenunggu: usage.menunggu,
      sisaCuti: Math.max(0, row.jatahCuti - usage.disetujui),
    }
  })

  return { year, items }
})
