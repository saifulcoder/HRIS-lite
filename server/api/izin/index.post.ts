import { and, eq, gte, inArray, lte } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { getLeaveUsageByEmployee } from '../../utils/leave'
import { enumerateDates } from '../../utils/time'

const dateRegex = /^\d{4}-\d{2}-\d{2}$/

const createIzinSchema = z.object({
  jenis: z.enum(['izin', 'sakit', 'cuti']),
  dari: z.string().regex(dateRegex, 'Tanggal mulai harus format YYYY-MM-DD.'),
  sampai: z.string().regex(dateRegex, 'Tanggal selesai harus format YYYY-MM-DD.'),
  alasan: z.string().trim().min(3, 'Alasan minimal 3 karakter.').max(500),
  lampiranUrl: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform(v => (v && v.length > 0 ? v : null))
    .refine(
      v => v === null || /^https?:\/\//i.test(v),
      'URL lampiran harus diawali http:// atau https://.',
    ),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const body = await readBody(event)
  const parsed = createIzinSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Data pengajuan izin tidak valid.',
    })
  }

  const { jenis, dari, sampai, alasan, lampiranUrl } = parsed.data
  const dates = enumerateDates(dari, sampai)
  if (dates.length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
    })
  }
  if (dates.length > 31) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Maksimal pengajuan adalah 31 hari berturut-turut.',
    })
  }

  const db = requireDb()

  const [overlap] = await db
    .select({ id: schema.izin.id })
    .from(schema.izin)
    .where(
      and(
        eq(schema.izin.pegawaiId, user.pegawaiId),
        inArray(schema.izin.status, ['menunggu', 'disetujui']),
        lte(schema.izin.dari, sampai),
        gte(schema.izin.sampai, dari),
      ),
    )
    .limit(1)

  if (overlap) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Tanggal pengajuan bertabrakan dengan pengajuan izin/cuti lain.',
    })
  }

  if (jenis === 'cuti') {
    const year = Number(dari.slice(0, 4))
    const [employee] = await db
      .select({ jatahCuti: schema.pegawai.jatahCuti })
      .from(schema.pegawai)
      .where(eq(schema.pegawai.id, user.pegawaiId))
      .limit(1)

    if (!employee) {
      throw createError({ statusCode: 404, statusMessage: 'Data pegawai tidak ditemukan.' })
    }

    const usageMap = await getLeaveUsageByEmployee(db, year, user.pegawaiId)
    const usage = usageMap.get(user.pegawaiId) || { disetujui: 0, menunggu: 0 }
    const tersedia = employee.jatahCuti - usage.disetujui - usage.menunggu

    if (dates.length > tersedia) {
      throw createError({
        statusCode: 400,
        statusMessage: `Sisa jatah cuti tidak mencukupi (tersedia ${Math.max(0, tersedia)} hari, diajukan ${dates.length} hari).`,
      })
    }
  }

  const [created] = await db
    .insert(schema.izin)
    .values({
      pegawaiId: user.pegawaiId,
      dari,
      sampai,
      jumlahHari: dates.length,
      jenis,
      alasan,
      lampiranUrl,
      status: 'menunggu',
    })
    .returning()

  setResponseStatus(event, 201)
  return created
})
