import { and, eq, gt, inArray, lt } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { calculateOvertimeHours } from '../../utils/overtime'
import { getAppSettings } from '../../utils/settings'
import { formatTimeHHmm, getServerDateString, timeToMinutes } from '../../utils/time'

const dateRegex = /^\d{4}-\d{2}-\d{2}$/
const timeRegex = /^(?:[01]\d|2[0-3]):[0-5]\d$/

const createLemburSchema = z
  .object({
    tanggal: z.string().regex(dateRegex, 'Format tanggal harus YYYY-MM-DD.'),
    mulai: z.string().regex(timeRegex, 'Format jam mulai harus HH:mm.'),
    selesai: z.string().regex(timeRegex, 'Format jam selesai harus HH:mm.'),
    pekerjaan: z.string().trim().min(3, 'Uraian pekerjaan minimal 3 karakter.').max(500),
  })
  .refine(
    data => timeToMinutes(data.selesai) > timeToMinutes(data.mulai),
    { message: 'Jam selesai harus lebih besar dari jam mulai.' },
  )
  .refine(
    data => timeToMinutes(data.selesai) - timeToMinutes(data.mulai) <= 960,
    { message: 'Durasi lembur maksimal 16 jam per pengajuan.' },
  )

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const body = await readBody(event)
  const parsed = createLemburSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Data pengajuan lembur tidak valid.',
    })
  }

  const { tanggal, mulai, selesai, pekerjaan } = parsed.data
  const db = requireDb()
  const settings = await getAppSettings(db)
  if (tanggal > getServerDateString(settings.zona_waktu)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Tidak dapat mengajukan lembur untuk tanggal mendatang.',
    })
  }

  const mulaiFull = `${mulai}:00`
  const selesaiFull = `${selesai}:00`

  const [overlap] = await db
    .select({ id: schema.lembur.id })
    .from(schema.lembur)
    .where(
      and(
        eq(schema.lembur.pegawaiId, user.pegawaiId),
        eq(schema.lembur.tanggal, tanggal),
        inArray(schema.lembur.status, ['menunggu', 'disetujui']),
        lt(schema.lembur.mulai, selesaiFull),
        gt(schema.lembur.selesai, mulaiFull),
      ),
    )
    .limit(1)

  if (overlap) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Jam lembur bertabrakan dengan pengajuan lembur lain pada tanggal tersebut.',
    })
  }

  const jam = calculateOvertimeHours(mulai, selesai)

  const [created] = await db
    .insert(schema.lembur)
    .values({
      pegawaiId: user.pegawaiId,
      tanggal,
      mulai: mulaiFull,
      selesai: selesaiFull,
      jam: jam.toFixed(2),
      pekerjaan,
      status: 'menunggu',
    })
    .returning()

  setResponseStatus(event, 201)
  return {
    ...created!,
    mulai: formatTimeHHmm(created!.mulai),
    selesai: formatTimeHHmm(created!.selesai),
    jam: Number(created!.jam),
  }
})
