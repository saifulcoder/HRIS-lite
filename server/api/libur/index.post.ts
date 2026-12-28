import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'

const createLiburSchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.'),
  keterangan: z.string().trim().min(2, 'Keterangan minimal 2 karakter.').max(200),
})

export default defineEventHandler(async (event) => {
  await requirePemilik(event)
  const body = await readBody(event)
  const parsed = createLiburSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Data hari libur tidak valid.',
    })
  }

  const db = requireDb()
  const [saved] = await db
    .insert(schema.libur)
    .values({
      tanggal: parsed.data.tanggal,
      keterangan: parsed.data.keterangan,
    })
    .onConflictDoUpdate({
      target: schema.libur.tanggal,
      set: { keterangan: parsed.data.keterangan },
    })
    .returning()

  setResponseStatus(event, 201)
  return saved
})
