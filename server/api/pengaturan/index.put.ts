import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'
import { getAppSettings } from '../../utils/settings'

const timeRegex = /^(?:[01]\d|2[0-3]):[0-5]\d$/

const updateSettingsSchema = z.object({
  nama_perusahaan: z.string().trim().min(1, 'Nama perusahaan wajib diisi.').max(100),
  zona_waktu: z.enum(['WIB', 'WITA', 'WIT']).default('WIB'),
  jam_masuk: z.string().regex(timeRegex, 'Format jam masuk harus HH:mm.'),
  jam_pulang: z.string().regex(timeRegex, 'Format jam pulang harus HH:mm.'),
  toleransi_telat_menit: z.coerce.number().int().min(0).max(180),
  kantor_lat: z.coerce.number().min(-90).max(90),
  kantor_lng: z.coerce.number().min(-180).max(180),
  kantor_radius_meter: z.coerce.number().int().min(10).max(50_000),
  tarif_lembur_mode: z.enum(['rumus_173', 'flat']),
  tarif_lembur_per_jam: z.coerce.number().min(0).max(100_000_000),
})

export default defineEventHandler(async (event) => {
  await requirePemilik(event)
  const body = await readBody(event)
  const parsed = updateSettingsSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Data pengaturan tidak valid.',
    })
  }

  const db = requireDb()
  const entries = Object.entries(parsed.data).map(([kunci, val]) => ({
    kunci,
    nilai: String(val),
  }))

  await db.transaction(async (tx) => {
    for (const item of entries) {
      await tx
        .insert(schema.pengaturan)
        .values(item)
        .onConflictDoUpdate({
          target: schema.pengaturan.kunci,
          set: { nilai: item.nilai },
        })
    }
  })

  return getAppSettings(db)
})
