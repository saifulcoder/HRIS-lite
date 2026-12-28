import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { getAppSettings } from '../../utils/settings'
import { formatTimeHHmm, getServerDateString, getServerTimeString } from '../../utils/time'

const clockOutSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  keterangan: z.string().trim().max(300).optional(),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const body = await readBody(event)
  const parsed = clockOutSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Koordinat GPS tidak valid. Pastikan izin lokasi aktif.',
    })
  }

  const db = requireDb()
  const settings = await getAppSettings(db)
  const now = new Date()
  const dateStr = getServerDateString(settings.zona_waktu, now)
  const timeFull = getServerTimeString(settings.zona_waktu, now, true)

  const [existing] = await db
    .select()
    .from(schema.kehadiran)
    .where(
      and(
        eq(schema.kehadiran.pegawaiId, user.pegawaiId),
        eq(schema.kehadiran.tanggal, dateStr),
      ),
    )
    .limit(1)

  if (!existing || !existing.jamMasuk) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Anda belum absen masuk hari ini.',
    })
  }

  if (existing.jamPulang) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Anda sudah absen pulang hari ini.',
    })
  }

  const nextNote = parsed.data.keterangan
    ? existing.keterangan
      ? `${existing.keterangan} | ${parsed.data.keterangan}`
      : parsed.data.keterangan
    : existing.keterangan

  const [updated] = await db
    .update(schema.kehadiran)
    .set({
      jamPulang: timeFull,
      latPulang: parsed.data.lat,
      lngPulang: parsed.data.lng,
      keterangan: nextNote,
      updatedAt: new Date(),
    })
    .where(eq(schema.kehadiran.id, existing.id))
    .returning()

  return {
    kehadiran: {
      ...updated!,
      jamMasuk: formatTimeHHmm(updated!.jamMasuk),
      jamPulang: formatTimeHHmm(updated!.jamPulang),
    },
    zonaWaktu: settings.zona_waktu,
  }
})
