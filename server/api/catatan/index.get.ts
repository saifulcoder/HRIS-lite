import { and, desc, eq, gte, lte } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { getAppSettings } from '../../utils/settings'
import { getMonthDateRange, getServerMonthString } from '../../utils/time'

const querySchema = z.object({
  bulan: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/).optional(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  pegawaiId: z.string().uuid().optional(),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const parsed = querySchema.safeParse(getQuery(event))
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Parameter filter catatan tidak valid.',
    })
  }

  const db = requireDb()
  const settings = await getAppSettings(db)
  const bulan = parsed.data.bulan || getServerMonthString(settings.zona_waktu)
  const conditions = []

  if (user.role === 'pemilik') {
    if (parsed.data.pegawaiId) {
      conditions.push(eq(schema.catatan.pegawaiId, parsed.data.pegawaiId))
    }
  }
  else {
    conditions.push(eq(schema.catatan.pegawaiId, user.pegawaiId))
  }

  if (parsed.data.tanggal) {
    conditions.push(eq(schema.catatan.tanggal, parsed.data.tanggal))
  }
  else {
    const { start, end } = getMonthDateRange(bulan)
    conditions.push(gte(schema.catatan.tanggal, start), lte(schema.catatan.tanggal, end))
  }

  const query = db
    .select({
      id: schema.catatan.id,
      pegawaiId: schema.catatan.pegawaiId,
      pegawaiNama: schema.pegawai.nama,
      pegawaiJabatan: schema.pegawai.jabatan,
      tanggal: schema.catatan.tanggal,
      isi: schema.catatan.isi,
      dibuatPada: schema.catatan.dibuatPada,
    })
    .from(schema.catatan)
    .innerJoin(schema.pegawai, eq(schema.catatan.pegawaiId, schema.pegawai.id))

  const items = conditions.length > 0
    ? await query.where(and(...conditions)).orderBy(desc(schema.catatan.tanggal), desc(schema.catatan.dibuatPada))
    : await query.orderBy(desc(schema.catatan.tanggal), desc(schema.catatan.dibuatPada))

  return { bulan, zonaWaktu: settings.zona_waktu, items }
})
