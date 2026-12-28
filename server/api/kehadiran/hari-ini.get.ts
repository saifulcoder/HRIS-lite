import { and, desc, eq } from 'drizzle-orm'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { getAppSettings } from '../../utils/settings'
import { formatTimeHHmm, getServerDateTimeInfo } from '../../utils/time'

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const db = requireDb()
  const settings = await getAppSettings(db)
  const info = getServerDateTimeInfo(settings.zona_waktu)

  const [todayRow] = await db
    .select()
    .from(schema.kehadiran)
    .where(
      and(
        eq(schema.kehadiran.pegawaiId, user.pegawaiId),
        eq(schema.kehadiran.tanggal, info.date),
      ),
    )
    .limit(1)

  const recentRows = await db
    .select()
    .from(schema.kehadiran)
    .where(eq(schema.kehadiran.pegawaiId, user.pegawaiId))
    .orderBy(desc(schema.kehadiran.tanggal))
    .limit(10)

  const normalize = (row: typeof schema.kehadiran.$inferSelect) => ({
    ...row,
    jamMasuk: formatTimeHHmm(row.jamMasuk),
    jamPulang: formatTimeHHmm(row.jamPulang),
  })

  return {
    zonaWaktu: info.zonaWaktu,
    timeZone: info.timeZone,
    date: info.date,
    time: info.time,
    dateWib: info.date,
    timeWib: info.time,
    today: todayRow ? normalize(todayRow) : null,
    recent: recentRows.map(normalize),
    settings: {
      nama_perusahaan: settings.nama_perusahaan,
      zona_waktu: settings.zona_waktu,
      jam_masuk: settings.jam_masuk,
      jam_pulang: settings.jam_pulang,
      toleransi_telat_menit: settings.toleransi_telat_menit,
      kantor_radius_meter: settings.kantor_radius_meter,
    },
  }
})
