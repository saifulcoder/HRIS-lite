import { and, desc, eq, gt } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'

const querySchema = z.object({
  pegawaiId: z.string().uuid().optional(),
  hanyaAktif: z.enum(['true', 'false']).optional(),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const parsed = querySchema.safeParse(getQuery(event))
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Parameter filter kasbon tidak valid.',
    })
  }

  const db = requireDb()
  const conditions = []

  if (user.role === 'pemilik') {
    if (parsed.data.pegawaiId) {
      conditions.push(eq(schema.kasbon.pegawaiId, parsed.data.pegawaiId))
    }
  }
  else {
    conditions.push(eq(schema.kasbon.pegawaiId, user.pegawaiId))
  }

  if (parsed.data.hanyaAktif === 'true') {
    conditions.push(gt(schema.kasbon.sisa, '0'))
  }

  const query = db
    .select({
      id: schema.kasbon.id,
      pegawaiId: schema.kasbon.pegawaiId,
      pegawaiNama: schema.pegawai.nama,
      pegawaiJabatan: schema.pegawai.jabatan,
      tanggal: schema.kasbon.tanggal,
      jumlah: schema.kasbon.jumlah,
      sisa: schema.kasbon.sisa,
      keterangan: schema.kasbon.keterangan,
      createdAt: schema.kasbon.createdAt,
      updatedAt: schema.kasbon.updatedAt,
    })
    .from(schema.kasbon)
    .innerJoin(schema.pegawai, eq(schema.kasbon.pegawaiId, schema.pegawai.id))

  const rows = conditions.length > 0
    ? await query.where(and(...conditions)).orderBy(desc(schema.kasbon.tanggal), desc(schema.kasbon.createdAt))
    : await query.orderBy(desc(schema.kasbon.tanggal), desc(schema.kasbon.createdAt))

  const items = rows.map(row => ({
    ...row,
    jumlah: Number(row.jumlah),
    sisa: Number(row.sisa),
  }))

  const totalSisa = items.reduce((sum, item) => sum + item.sisa, 0)
  return { items, totalSisa }
})
