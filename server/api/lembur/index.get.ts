import { and, desc, eq, gte, lte } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { calculateOvertimePay } from '../../utils/overtime'
import { getAppSettings } from '../../utils/settings'
import { formatTimeHHmm, getMonthDateRange } from '../../utils/time'

const querySchema = z.object({
  status: z.enum(['menunggu', 'disetujui', 'ditolak']).optional(),
  scope: z.enum(['mine', 'all']).optional(),
  bulan: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/).optional(),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const parsed = querySchema.safeParse(getQuery(event))
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Parameter filter lembur tidak valid.',
    })
  }

  const db = requireDb()
  const settings = await getAppSettings(db)
  const conditions = []

  if (user.role !== 'pemilik' || parsed.data.scope === 'mine') {
    conditions.push(eq(schema.lembur.pegawaiId, user.pegawaiId))
  }
  if (parsed.data.status) {
    conditions.push(eq(schema.lembur.status, parsed.data.status))
  }
  if (parsed.data.bulan) {
    const { start, end } = getMonthDateRange(parsed.data.bulan)
    conditions.push(gte(schema.lembur.tanggal, start), lte(schema.lembur.tanggal, end))
  }

  const query = db
    .select({
      id: schema.lembur.id,
      pegawaiId: schema.lembur.pegawaiId,
      pegawaiNama: schema.pegawai.nama,
      pegawaiJabatan: schema.pegawai.jabatan,
      gajiPokok: schema.pegawai.gajiPokok,
      tanggal: schema.lembur.tanggal,
      mulai: schema.lembur.mulai,
      selesai: schema.lembur.selesai,
      jam: schema.lembur.jam,
      pekerjaan: schema.lembur.pekerjaan,
      status: schema.lembur.status,
      disetujuiOleh: schema.lembur.disetujuiOleh,
      disetujuiPada: schema.lembur.disetujuiPada,
      createdAt: schema.lembur.createdAt,
    })
    .from(schema.lembur)
    .innerJoin(schema.pegawai, eq(schema.lembur.pegawaiId, schema.pegawai.id))

  const rows = conditions.length > 0
    ? await query.where(and(...conditions)).orderBy(desc(schema.lembur.tanggal), desc(schema.lembur.createdAt))
    : await query.orderBy(desc(schema.lembur.tanggal), desc(schema.lembur.createdAt))

  const items = rows.map(({ gajiPokok, ...row }) => {
    const jam = Number(row.jam)
    return {
      ...row,
      mulai: formatTimeHHmm(row.mulai),
      selesai: formatTimeHHmm(row.selesai),
      jam,
      estimasiUpah: calculateOvertimePay(jam, Number(gajiPokok), settings),
    }
  })

  return {
    items,
    settings: {
      tarif_lembur_mode: settings.tarif_lembur_mode,
      tarif_lembur_per_jam: settings.tarif_lembur_per_jam,
    },
  }
})
