import { and, asc, gte, lte } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { getAppSettings } from '../../utils/settings'
import { getMonthDateRange, getServerYear } from '../../utils/time'

const querySchema = z.object({
  tahun: z.string().regex(/^\d{4}$/).optional(),
  bulan: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/).optional(),
})

export default defineEventHandler(async (event) => {
  await requireAuthUser(event)
  const parsed = querySchema.safeParse(getQuery(event))
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Parameter filter hari libur tidak valid.',
    })
  }

  const db = requireDb()
  const settings = await getAppSettings(db)
  const { start, end } = parsed.data.bulan
    ? getMonthDateRange(parsed.data.bulan)
    : (() => {
        const y = parsed.data.tahun || String(getServerYear(settings.zona_waktu))
        return { start: `${y}-01-01`, end: `${y}-12-31` }
      })()

  const items = await db
    .select()
    .from(schema.libur)
    .where(and(gte(schema.libur.tanggal, start), lte(schema.libur.tanggal, end)))
    .orderBy(asc(schema.libur.tanggal))

  return { items }
})
