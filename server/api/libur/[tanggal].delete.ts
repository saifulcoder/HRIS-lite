import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal tidak valid.')

export default defineEventHandler(async (event) => {
  await requirePemilik(event)

  const parsed = dateSchema.safeParse(getRouterParam(event, 'tanggal'))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Format tanggal tidak valid.' })
  }

  const db = requireDb()
  const [deleted] = await db
    .delete(schema.libur)
    .where(eq(schema.libur.tanggal, parsed.data))
    .returning()

  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Hari libur tidak ditemukan.' })
  }

  return { ok: true }
})
