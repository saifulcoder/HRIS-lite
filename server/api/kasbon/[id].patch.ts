import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'

const idSchema = z.string().uuid('ID kasbon tidak valid.')
const updateKasbonSchema = z.object({
  bayar: z.coerce.number().positive('Nominal pembayaran harus lebih dari 0.').max(1_000_000_000).optional(),
  keterangan: z.string().trim().max(300).optional().nullable(),
})

export default defineEventHandler(async (event) => {
  await requirePemilik(event)

  const idParsed = idSchema.safeParse(getRouterParam(event, 'id'))
  if (!idParsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'ID kasbon tidak valid.' })
  }
  const id = idParsed.data

  const body = await readBody(event)
  const parsed = updateKasbonSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Data kasbon tidak valid.',
    })
  }

  const db = requireDb()
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(schema.kasbon)
      .where(eq(schema.kasbon.id, id))
      .limit(1)

    if (!row) {
      throw createError({ statusCode: 404, statusMessage: 'Data kasbon tidak ditemukan.' })
    }

    const currentSisa = Number(row.sisa)
    let nextSisa = currentSisa

    if (parsed.data.bayar !== undefined) {
      if (currentSisa <= 0) {
        throw createError({ statusCode: 400, statusMessage: 'Kasbon ini sudah lunas.' })
      }
      if (parsed.data.bayar > currentSisa) {
        throw createError({
          statusCode: 400,
          statusMessage: 'Nominal pembayaran melebihi sisa kasbon.',
        })
      }
      nextSisa = Math.round((currentSisa - parsed.data.bayar) * 100) / 100
    }

    const [updated] = await tx
      .update(schema.kasbon)
      .set({
        sisa: nextSisa.toFixed(2),
        ...(parsed.data.keterangan !== undefined ? { keterangan: parsed.data.keterangan || null } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.kasbon.id, id))
      .returning()

    return {
      ...updated!,
      jumlah: Number(updated!.jumlah),
      sisa: Number(updated!.sisa),
    }
  })
})
