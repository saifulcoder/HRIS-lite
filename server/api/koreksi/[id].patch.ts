import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'
import { determineAttendanceStatus, getAppSettings } from '../../utils/settings'
import { formatTimeHHmm } from '../../utils/time'

const idSchema = z.string().uuid('ID koreksi absen tidak valid.')
const actionSchema = z.object({
  status: z.enum(['disetujui', 'ditolak']),
})

export default defineEventHandler(async (event) => {
  const pemilik = await requirePemilik(event)

  const idParsed = idSchema.safeParse(getRouterParam(event, 'id'))
  if (!idParsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'ID koreksi absen tidak valid.' })
  }
  const id = idParsed.data

  const body = await readBody(event)
  const parsed = actionSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Status persetujuan tidak valid.' })
  }

  const db = requireDb()

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(schema.koreksiAbsen)
      .where(eq(schema.koreksiAbsen.id, id))
      .limit(1)

    if (!row) {
      throw createError({ statusCode: 404, statusMessage: 'Pengajuan koreksi absen tidak ditemukan.' })
    }

    if (row.status !== 'menunggu') {
      throw createError({
        statusCode: 409,
        statusMessage: `Pengajuan ini sudah ${row.status}.`,
      })
    }

    const [updated] = await tx
      .update(schema.koreksiAbsen)
      .set({
        status: parsed.data.status,
        disetujuiOleh: pemilik.pegawaiId,
        disetujuiPada: new Date(),
      })
      .where(eq(schema.koreksiAbsen.id, id))
      .returning()

    if (parsed.data.status === 'disetujui') {
      const [existing] = await tx
        .select()
        .from(schema.kehadiran)
        .where(
          and(
            eq(schema.kehadiran.pegawaiId, row.pegawaiId),
            eq(schema.kehadiran.tanggal, row.tanggal),
          ),
        )
        .limit(1)

      const settings = await getAppSettings(tx)
      const finalMasuk = row.masukBaru ?? existing?.jamMasuk ?? null
      const finalPulang = row.pulangBaru ?? existing?.jamPulang ?? null
      const nextStatus = finalMasuk
        ? determineAttendanceStatus(finalMasuk.slice(0, 5), settings)
        : (existing?.status ?? 'hadir')

      const nextNote = existing?.keterangan
        ? `${existing.keterangan} | Koreksi: ${row.alasan}`
        : `Koreksi: ${row.alasan}`

      await tx
        .insert(schema.kehadiran)
        .values({
          pegawaiId: row.pegawaiId,
          tanggal: row.tanggal,
          jamMasuk: finalMasuk,
          jamPulang: finalPulang,
          status: nextStatus,
          keterangan: nextNote,
        })
        .onConflictDoUpdate({
          target: [schema.kehadiran.pegawaiId, schema.kehadiran.tanggal],
          set: {
            jamMasuk: finalMasuk,
            jamPulang: finalPulang,
            status: nextStatus,
            keterangan: nextNote,
            updatedAt: new Date(),
          },
        })
    }

    return {
      ...updated!,
      masukLama: formatTimeHHmm(updated!.masukLama),
      pulangLama: formatTimeHHmm(updated!.pulangLama),
      masukBaru: formatTimeHHmm(updated!.masukBaru),
      pulangBaru: formatTimeHHmm(updated!.pulangBaru),
    }
  })
})
