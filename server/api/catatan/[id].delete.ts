import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'

const idSchema = z.string().uuid('ID catatan tidak valid.')

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)

  const idParsed = idSchema.safeParse(getRouterParam(event, 'id'))
  if (!idParsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'ID catatan tidak valid.' })
  }
  const id = idParsed.data

  const db = requireDb()
  const [row] = await db
    .select()
    .from(schema.catatan)
    .where(eq(schema.catatan.id, id))
    .limit(1)

  if (!row) {
    throw createError({ statusCode: 404, statusMessage: 'Catatan tidak ditemukan.' })
  }

  if (row.pegawaiId !== user.pegawaiId && user.role !== 'pemilik') {
    throw createError({
      statusCode: 403,
      statusMessage: 'Tidak berhak menghapus catatan ini.',
    })
  }

  await db.delete(schema.catatan).where(eq(schema.catatan.id, id))
  return { ok: true }
})
