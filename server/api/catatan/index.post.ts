import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { getAppSettings } from '../../utils/settings'
import { getServerDateString } from '../../utils/time'

const dateRegex = /^\d{4}-\d{2}-\d{2}$/

const createCatatanSchema = z.object({
  tanggal: z.string().regex(dateRegex, 'Format tanggal harus YYYY-MM-DD.').optional(),
  isi: z.string().trim().min(3, 'Catatan minimal 3 karakter.').max(2000),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const body = await readBody(event)
  const parsed = createCatatanSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Catatan tidak valid.',
    })
  }

  const db = requireDb()
  const settings = await getAppSettings(db)
  const today = getServerDateString(settings.zona_waktu)
  const tanggal = parsed.data.tanggal || today
  if (tanggal > today) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Tidak dapat menulis catatan untuk tanggal mendatang.',
    })
  }
  const [created] = await db
    .insert(schema.catatan)
    .values({
      pegawaiId: user.pegawaiId,
      tanggal,
      isi: parsed.data.isi,
    })
    .returning()

  setResponseStatus(event, 201)
  return created
})
