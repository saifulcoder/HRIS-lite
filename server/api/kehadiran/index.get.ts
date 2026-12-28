import { and, desc, eq, gte, lte } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { getAppSettings } from '../../utils/settings'
import { formatTimeHHmm, getMonthDateRange, getServerMonthString } from '../../utils/time'

const querySchema = z.object({
  bulan: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/).optional(),
  pegawaiId: z.string().uuid().optional(),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const parsed = querySchema.safeParse(getQuery(event))
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Parameter filter kehadiran tidak valid.',
    })
  }

  const db = requireDb()
  const settings = await getAppSettings(db)
  const bulan = parsed.data.bulan || getServerMonthString(settings.zona_waktu)
  const { start, end } = getMonthDateRange(bulan)

  const conditions = [
    gte(schema.kehadiran.tanggal, start),
    lte(schema.kehadiran.tanggal, end),
  ]

  if (user.role === 'pemilik') {
    if (parsed.data.pegawaiId) {
      conditions.push(eq(schema.kehadiran.pegawaiId, parsed.data.pegawaiId))
    }
  }
  else {
    conditions.push(eq(schema.kehadiran.pegawaiId, user.pegawaiId))
  }

  const rows = await db
    .select({
      id: schema.kehadiran.id,
      pegawaiId: schema.kehadiran.pegawaiId,
      pegawaiNama: schema.pegawai.nama,
      pegawaiJabatan: schema.pegawai.jabatan,
      tanggal: schema.kehadiran.tanggal,
      jamMasuk: schema.kehadiran.jamMasuk,
      jamPulang: schema.kehadiran.jamPulang,
      lat: schema.kehadiran.lat,
      lng: schema.kehadiran.lng,
      latPulang: schema.kehadiran.latPulang,
      lngPulang: schema.kehadiran.lngPulang,
      jarakMeter: schema.kehadiran.jarakMeter,
      diLuarRadius: schema.kehadiran.diLuarRadius,
      status: schema.kehadiran.status,
      keterangan: schema.kehadiran.keterangan,
    })
    .from(schema.kehadiran)
    .innerJoin(schema.pegawai, eq(schema.kehadiran.pegawaiId, schema.pegawai.id))
    .where(and(...conditions))
    .orderBy(desc(schema.kehadiran.tanggal), schema.pegawai.nama)

  return {
    bulan,
    items: rows.map(row => ({
      ...row,
      jamMasuk: formatTimeHHmm(row.jamMasuk),
      jamPulang: formatTimeHHmm(row.jamPulang),
    })),
  }
})
