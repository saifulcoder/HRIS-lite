import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'

const createKasbonSchema = z.object({
  pegawaiId: z.string().uuid('Pegawai wajib dipilih.'),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.'),
  jumlah: z.coerce.number().positive('Jumlah kasbon harus lebih dari 0.').max(1_000_000_000),
  keterangan: z.string().trim().max(300).optional().nullable(),
})

export default defineEventHandler(async (event) => {
  await requirePemilik(event)
  const body = await readBody(event)
  const parsed = createKasbonSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Data kasbon tidak valid.',
    })
  }

  const db = requireDb()
  const [emp] = await db
    .select({ id: schema.pegawai.id })
    .from(schema.pegawai)
    .where(eq(schema.pegawai.id, parsed.data.pegawaiId))
    .limit(1)

  if (!emp) {
    throw createError({ statusCode: 404, statusMessage: 'Pegawai tidak ditemukan.' })
  }

  const nominal = parsed.data.jumlah.toFixed(2)
  const [created] = await db
    .insert(schema.kasbon)
    .values({
      pegawaiId: parsed.data.pegawaiId,
      tanggal: parsed.data.tanggal,
      jumlah: nominal,
      sisa: nominal,
      keterangan: parsed.data.keterangan || null,
    })
    .returning()

  setResponseStatus(event, 201)
  return {
    ...created!,
    jumlah: Number(created!.jumlah),
    sisa: Number(created!.sisa),
  }
})
