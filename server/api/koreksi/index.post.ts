import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { getAppSettings } from '../../utils/settings'
import { formatTimeHHmm, getServerDateString, timeToMinutes } from '../../utils/time'

const dateRegex = /^\d{4}-\d{2}-\d{2}$/
const timeRegex = /^(?:[01]\d|2[0-3]):[0-5]\d$/

const optionalTime = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform(v => (v && v.length > 0 ? v : null))
  .refine(v => v === null || timeRegex.test(v), 'Format jam harus HH:mm.')

const createKoreksiSchema = z
  .object({
    tanggal: z.string().regex(dateRegex, 'Format tanggal harus YYYY-MM-DD.'),
    masukBaru: optionalTime,
    pulangBaru: optionalTime,
    alasan: z.string().trim().min(3, 'Alasan minimal 3 karakter.').max(500),
  })
  .refine(
    data => data.masukBaru !== null || data.pulangBaru !== null,
    { message: 'Isi minimal jam masuk baru atau jam pulang baru.' },
  )
  .refine(
    data => !data.masukBaru || !data.pulangBaru || timeToMinutes(data.pulangBaru) > timeToMinutes(data.masukBaru),
    { message: 'Jam pulang baru harus lebih besar dari jam masuk baru.' },
  )

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const body = await readBody(event)
  const parsed = createKoreksiSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Data koreksi absen tidak valid.',
    })
  }

  const { tanggal, masukBaru, pulangBaru, alasan } = parsed.data
  const db = requireDb()
  const settings = await getAppSettings(db)
  if (tanggal > getServerDateString(settings.zona_waktu)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Tidak dapat mengajukan koreksi absen untuk tanggal mendatang.',
    })
  }

  const [pending] = await db
    .select({ id: schema.koreksiAbsen.id })
    .from(schema.koreksiAbsen)
    .where(
      and(
        eq(schema.koreksiAbsen.pegawaiId, user.pegawaiId),
        eq(schema.koreksiAbsen.tanggal, tanggal),
        eq(schema.koreksiAbsen.status, 'menunggu'),
      ),
    )
    .limit(1)

  if (pending) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Masih ada pengajuan koreksi absen yang menunggu pada tanggal tersebut.',
    })
  }

  const [existing] = await db
    .select()
    .from(schema.kehadiran)
    .where(
      and(
        eq(schema.kehadiran.pegawaiId, user.pegawaiId),
        eq(schema.kehadiran.tanggal, tanggal),
      ),
    )
    .limit(1)

  const [created] = await db
    .insert(schema.koreksiAbsen)
    .values({
      pegawaiId: user.pegawaiId,
      tanggal,
      masukLama: existing?.jamMasuk ?? null,
      pulangLama: existing?.jamPulang ?? null,
      masukBaru: masukBaru ? `${masukBaru}:00` : null,
      pulangBaru: pulangBaru ? `${pulangBaru}:00` : null,
      alasan,
      status: 'menunggu',
    })
    .returning()

  setResponseStatus(event, 201)
  return {
    ...created!,
    masukLama: formatTimeHHmm(created!.masukLama),
    pulangLama: formatTimeHHmm(created!.pulangLama),
    masukBaru: formatTimeHHmm(created!.masukBaru),
    pulangBaru: formatTimeHHmm(created!.pulangBaru),
  }
})
