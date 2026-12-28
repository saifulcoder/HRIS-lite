import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'

const idSchema = z.string().uuid('ID kasbon tidak valid.')

export default defineEventHandler(async (event) => {
  await requirePemilik(event)

  const idParsed = idSchema.safeParse(getRouterParam(event, 'id'))
  if (!idParsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'ID kasbon tidak valid.' })
  }

  const db = requireDb()
  const [deleted] = await db
    .delete(schema.kasbon)
    .where(eq(schema.kasbon.id, idParsed.data))
    .returning()

  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Data kasbon tidak ditemukan.' })
  }

  return { ok: true }
})
