import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'

const idSchema = z.string().uuid('ID lembur tidak valid.')

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)

  const idParsed = idSchema.safeParse(getRouterParam(event, 'id'))
  if (!idParsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'ID lembur tidak valid.' })
  }
  const id = idParsed.data

  const db = requireDb()
  const [row] = await db
    .select()
    .from(schema.lembur)
    .where(eq(schema.lembur.id, id))
    .limit(1)

  if (!row) {
    throw createError({ statusCode: 404, statusMessage: 'Pengajuan lembur tidak ditemukan.' })
  }

  if (row.pegawaiId !== user.pegawaiId && user.role !== 'pemilik') {
    throw createError({ statusCode: 403, statusMessage: 'Tidak berhak membatalkan lembur ini.' })
  }

  if (row.status !== 'menunggu') {
    throw createError({
      statusCode: 409,
      statusMessage: 'Hanya pengajuan lembur berstatus menunggu yang dapat dibatalkan.',
    })
  }

  await db.delete(schema.lembur).where(eq(schema.lembur.id, id))
  return { ok: true }
})
