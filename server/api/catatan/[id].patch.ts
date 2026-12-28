import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'

const idSchema = z.string().uuid('ID catatan tidak valid.')
const updateCatatanSchema = z.object({
  isi: z.string().trim().min(3, 'Catatan minimal 3 karakter.').max(2000),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)

  const idParsed = idSchema.safeParse(getRouterParam(event, 'id'))
  if (!idParsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'ID catatan tidak valid.' })
  }
  const id = idParsed.data

  const body = await readBody(event)
  const parsed = updateCatatanSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Catatan tidak valid.',
    })
  }

  const db = requireDb()
  const [row] = await db
    .select()
    .from(schema.catatan)
    .where(eq(schema.catatan.id, id))
    .limit(1)

  if (!row) {
    throw createError({ statusCode: 404, statusMessage: 'Catatan tidak ditemukan.' })
  }

  if (row.pegawaiId !== user.pegawaiId) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Anda hanya dapat mengedit catatan milik sendiri.',
    })
  }

  const [updated] = await db
    .update(schema.catatan)
    .set({ isi: parsed.data.isi })
    .where(eq(schema.catatan.id, id))
    .returning()

  return updated
})
