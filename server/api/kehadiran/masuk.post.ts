import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { determineAttendanceStatus, getAppSettings } from '../../utils/settings'
import {
  calculateDistanceMeters,
  formatTimeHHmm,
  getServerDateString,
  getServerTimeString,
} from '../../utils/time'

const clockInSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  keterangan: z.string().trim().max(300).optional(),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const body = await readBody(event)
  const parsed = clockInSchema.safeParse(body)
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
  const timeShort = timeFull.slice(0, 5)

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

  if (existing?.jamMasuk) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Anda sudah absen masuk hari ini.',
    })
  }

  if (existing && ['izin', 'sakit', 'cuti'].includes(existing.status)) {
    throw createError({
      statusCode: 409,
      statusMessage: `Hari ini Anda tercatat ${existing.status}.`,
    })
  }

  const jarakMeter = calculateDistanceMeters(
    parsed.data.lat,
    parsed.data.lng,
    settings.kantor_lat,
    settings.kantor_lng,
  )
  const diLuarRadius = jarakMeter > settings.kantor_radius_meter
  const status = determineAttendanceStatus(timeShort, settings)

  const [saved] = await db
    .insert(schema.kehadiran)
    .values({
      pegawaiId: user.pegawaiId,
      tanggal: dateStr,
      jamMasuk: timeFull,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      jarakMeter,
      diLuarRadius,
      status,
      keterangan: parsed.data.keterangan || null,
    })
    .onConflictDoUpdate({
      target: [schema.kehadiran.pegawaiId, schema.kehadiran.tanggal],
      set: {
        jamMasuk: timeFull,
        lat: parsed.data.lat,
        lng: parsed.data.lng,
        jarakMeter,
        diLuarRadius,
        status,
        keterangan: parsed.data.keterangan || null,
        updatedAt: new Date(),
      },
    })
    .returning()

  return {
    kehadiran: {
      ...saved!,
      jamMasuk: formatTimeHHmm(saved!.jamMasuk),
      jamPulang: formatTimeHHmm(saved!.jamPulang),
    },
    jarakMeter,
    diLuarRadius,
    radiusKantor: settings.kantor_radius_meter,
    zonaWaktu: settings.zona_waktu,
  }
})
