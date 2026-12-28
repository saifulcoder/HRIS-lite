import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { formatTimeHHmm } from '../../utils/time'

const querySchema = z.object({
  status: z.enum(['menunggu', 'disetujui', 'ditolak']).optional(),
  scope: z.enum(['mine', 'all']).optional(),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const parsed = querySchema.safeParse(getQuery(event))
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Parameter filter koreksi absen tidak valid.',
    })
  }

  const db = requireDb()
  const conditions = []

  if (user.role !== 'pemilik' || parsed.data.scope === 'mine') {
    conditions.push(eq(schema.koreksiAbsen.pegawaiId, user.pegawaiId))
  }
  if (parsed.data.status) {
    conditions.push(eq(schema.koreksiAbsen.status, parsed.data.status))
  }

  const query = db
    .select({
      id: schema.koreksiAbsen.id,
      pegawaiId: schema.koreksiAbsen.pegawaiId,
      pegawaiNama: schema.pegawai.nama,
      pegawaiJabatan: schema.pegawai.jabatan,
      tanggal: schema.koreksiAbsen.tanggal,
      masukLama: schema.koreksiAbsen.masukLama,
      pulangLama: schema.koreksiAbsen.pulangLama,
      masukBaru: schema.koreksiAbsen.masukBaru,
      pulangBaru: schema.koreksiAbsen.pulangBaru,
      alasan: schema.koreksiAbsen.alasan,
      status: schema.koreksiAbsen.status,
      disetujuiOleh: schema.koreksiAbsen.disetujuiOleh,
      disetujuiPada: schema.koreksiAbsen.disetujuiPada,
      createdAt: schema.koreksiAbsen.createdAt,
    })
    .from(schema.koreksiAbsen)
    .innerJoin(schema.pegawai, eq(schema.koreksiAbsen.pegawaiId, schema.pegawai.id))

  const rows = conditions.length > 0
    ? await query.where(and(...conditions)).orderBy(desc(schema.koreksiAbsen.createdAt))
    : await query.orderBy(desc(schema.koreksiAbsen.createdAt))

  return {
    items: rows.map(row => ({
      ...row,
      masukLama: formatTimeHHmm(row.masukLama),
      pulangLama: formatTimeHHmm(row.pulangLama),
      masukBaru: formatTimeHHmm(row.masukBaru),
      pulangBaru: formatTimeHHmm(row.pulangBaru),
    })),
  }
})
