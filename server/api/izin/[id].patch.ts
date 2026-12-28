import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'
import { getLeaveUsageByEmployee } from '../../utils/leave'
import { enumerateDates } from '../../utils/time'

const idSchema = z.string().uuid('ID pengajuan tidak valid.')
const actionSchema = z.object({
  status: z.enum(['disetujui', 'ditolak']),
})

export default defineEventHandler(async (event) => {
  const pemilik = await requirePemilik(event)

  const idParsed = idSchema.safeParse(getRouterParam(event, 'id'))
  if (!idParsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'ID pengajuan tidak valid.' })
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
      .from(schema.izin)
      .where(eq(schema.izin.id, id))
      .limit(1)

    if (!row) {
      throw createError({ statusCode: 404, statusMessage: 'Pengajuan izin tidak ditemukan.' })
    }

    if (row.status !== 'menunggu') {
      throw createError({
        statusCode: 409,
        statusMessage: `Pengajuan ini sudah ${row.status}.`,
      })
    }

    if (parsed.data.status === 'disetujui' && row.jenis === 'cuti') {
      const year = Number(row.dari.slice(0, 4))
      const [employee] = await tx
        .select({ jatahCuti: schema.pegawai.jatahCuti })
        .from(schema.pegawai)
        .where(eq(schema.pegawai.id, row.pegawaiId))
        .limit(1)

      const usageMap = await getLeaveUsageByEmployee(tx, year, row.pegawaiId)
      const usage = usageMap.get(row.pegawaiId) || { disetujui: 0, menunggu: 0 }
      const sisa = (employee?.jatahCuti ?? 0) - usage.disetujui

      if (row.jumlahHari > sisa) {
        throw createError({
          statusCode: 400,
          statusMessage: `Sisa jatah cuti pegawai tidak mencukupi (tersisa ${Math.max(0, sisa)} hari).`,
        })
      }
    }

    const [updated] = await tx
      .update(schema.izin)
      .set({
        status: parsed.data.status,
        disetujuiOleh: pemilik.pegawaiId,
        disetujuiPada: new Date(),
      })
      .where(eq(schema.izin.id, id))
      .returning()

    if (parsed.data.status === 'disetujui') {
      const dates = enumerateDates(row.dari, row.sampai)
      for (const tanggal of dates) {
        await tx
          .insert(schema.kehadiran)
          .values({
            pegawaiId: row.pegawaiId,
            tanggal,
            status: row.jenis,
            keterangan: row.alasan,
          })
          .onConflictDoUpdate({
            target: [schema.kehadiran.pegawaiId, schema.kehadiran.tanggal],
            set: {
              status: row.jenis,
              keterangan: row.alasan,
              updatedAt: new Date(),
            },
          })
      }
    }

    return updated
  })
})
