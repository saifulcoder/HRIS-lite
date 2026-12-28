import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { getLeaveUsageByEmployee } from '../../utils/leave'
import { getAppSettings } from '../../utils/settings'
import { getServerYear } from '../../utils/time'

const querySchema = z.object({
  status: z.enum(['menunggu', 'disetujui', 'ditolak']).optional(),
  scope: z.enum(['mine', 'all']).optional(),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const parsed = querySchema.safeParse(getQuery(event))
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Parameter filter izin tidak valid.',
    })
  }

  const db = requireDb()
  const conditions = []

  if (user.role !== 'pemilik' || parsed.data.scope === 'mine') {
    conditions.push(eq(schema.izin.pegawaiId, user.pegawaiId))
  }
  if (parsed.data.status) {
    conditions.push(eq(schema.izin.status, parsed.data.status))
  }

  const query = db
    .select({
      id: schema.izin.id,
      pegawaiId: schema.izin.pegawaiId,
      pegawaiNama: schema.pegawai.nama,
      pegawaiJabatan: schema.pegawai.jabatan,
      dari: schema.izin.dari,
      sampai: schema.izin.sampai,
      jumlahHari: schema.izin.jumlahHari,
      jenis: schema.izin.jenis,
      alasan: schema.izin.alasan,
      lampiranUrl: schema.izin.lampiranUrl,
      status: schema.izin.status,
      disetujuiOleh: schema.izin.disetujuiOleh,
      disetujuiPada: schema.izin.disetujuiPada,
      createdAt: schema.izin.createdAt,
    })
    .from(schema.izin)
    .innerJoin(schema.pegawai, eq(schema.izin.pegawaiId, schema.pegawai.id))

  const items = conditions.length > 0
    ? await query.where(and(...conditions)).orderBy(desc(schema.izin.createdAt))
    : await query.orderBy(desc(schema.izin.createdAt))

  const settings = await getAppSettings(db)
  const year = getServerYear(settings.zona_waktu)
  const [me] = await db
    .select({ jatahCuti: schema.pegawai.jatahCuti })
    .from(schema.pegawai)
    .where(eq(schema.pegawai.id, user.pegawaiId))
    .limit(1)

  const leaveMap = await getLeaveUsageByEmployee(db, year, user.pegawaiId)
  const usage = leaveMap.get(user.pegawaiId) || { disetujui: 0, menunggu: 0 }
  const jatahCuti = me?.jatahCuti ?? 0

  return {
    items,
    ringkasanCuti: {
      tahun: year,
      jatahCuti,
      cutiTerpakai: usage.disetujui,
      cutiMenunggu: usage.menunggu,
      sisaCuti: Math.max(0, jatahCuti - usage.disetujui),
    },
  }
})
