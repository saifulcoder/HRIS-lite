import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'
import { formatTimeHHmm } from '../../utils/time'

const idSchema = z.string().uuid('ID lembur tidak valid.')
const actionSchema = z.object({
  status: z.enum(['disetujui', 'ditolak']),
})

export default defineEventHandler(async (event) => {
  const pemilik = await requirePemilik(event)

  const idParsed = idSchema.safeParse(getRouterParam(event, 'id'))
  if (!idParsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'ID lembur tidak valid.' })
  }
  const id = idParsed.data

  const body = await readBody(event)
  const parsed = actionSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Status persetujuan tidak valid.' })
  }

  const db = requireDb()
  const [row] = await db
    .select()
    .from(schema.lembur)
    .where(eq(schema.lembur.id, id))
    .limit(1)

  if (!row) {
    throw createError({ statusCode: 404, statusMessage: 'Pengajuan lembur tidak ditemukan.' })
  }

  if (row.status !== 'menunggu') {
    throw createError({
      statusCode: 409,
      statusMessage: `Pengajuan ini sudah ${row.status}.`,
    })
  }

  const [updated] = await db
    .update(schema.lembur)
    .set({
      status: parsed.data.status,
      disetujuiOleh: pemilik.pegawaiId,
      disetujuiPada: new Date(),
    })
    .where(eq(schema.lembur.id, id))
    .returning()

  return {
    ...updated!,
    mulai: formatTimeHHmm(updated!.mulai),
    selesai: formatTimeHHmm(updated!.selesai),
    jam: Number(updated!.jam),
  }
})
