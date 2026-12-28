import { and, asc, eq, gt, gte, inArray, lte } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { buildWhatsappSlipText, getWorkingDaysInMonth, summarizeAttendanceForEmployee } from '../../utils/payroll'
import { getAppSettings } from '../../utils/settings'
import { getMonthDateRange, getServerDateString, getServerMonthString } from '../../utils/time'

const querySchema = z.object({
  periode: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/).optional(),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const parsed = querySchema.safeParse(getQuery(event))
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Parameter periode tidak valid.',
    })
  }

  const db = requireDb()
  const settings = await getAppSettings(db)

  const periode = parsed.data.periode || getServerMonthString(settings.zona_waktu)
  const { start, end } = getMonthDateRange(periode)
  const todayStr = getServerDateString(settings.zona_waktu)
  const currentMonth = todayStr.slice(0, 7)
  const maxDateExclusive = periode === currentMonth ? todayStr : periode > currentMonth ? start : undefined

  const conditions = [eq(schema.gaji.periode, periode)]
  if (user.role !== 'pemilik') {
    conditions.push(
      eq(schema.gaji.pegawaiId, user.pegawaiId),
      inArray(schema.gaji.status, ['final', 'dibayar']),
    )
  }

  const rows = await db
    .select({
      id: schema.gaji.id,
      pegawaiId: schema.gaji.pegawaiId,
      pegawaiNama: schema.pegawai.nama,
      pegawaiJabatan: schema.pegawai.jabatan,
      pegawaiHp: schema.pegawai.hp,
      pegawaiTglMasuk: schema.pegawai.tglMasuk,
      periode: schema.gaji.periode,
      gajiPokok: schema.gaji.gajiPokok,
      lembur: schema.gaji.lembur,
      potongan: schema.gaji.potongan,
      total: schema.gaji.total,
      status: schema.gaji.status,
      updatedAt: schema.gaji.updatedAt,
    })
    .from(schema.gaji)
    .innerJoin(schema.pegawai, eq(schema.gaji.pegawaiId, schema.pegawai.id))
    .where(and(...conditions))
    .orderBy(asc(schema.pegawai.nama))

  const [holidays, attendanceRows, openKasbons] = await Promise.all([
    db.select().from(schema.libur).where(and(gte(schema.libur.tanggal, start), lte(schema.libur.tanggal, end))),
    db.select().from(schema.kehadiran).where(and(gte(schema.kehadiran.tanggal, start), lte(schema.kehadiran.tanggal, end))),
    user.role === 'pemilik'
      ? db.select({ pegawaiId: schema.kasbon.pegawaiId, sisa: schema.kasbon.sisa }).from(schema.kasbon).where(gt(schema.kasbon.sisa, '0'))
      : Promise.resolve([]),
  ])

  const workingDays = getWorkingDaysInMonth(periode, new Set(holidays.map(h => h.tanggal)), maxDateExclusive)

  const attByEmp = new Map<string, typeof attendanceRows>()
  for (const r of attendanceRows) {
    const list = attByEmp.get(r.pegawaiId) || []
    list.push(r)
    attByEmp.set(r.pegawaiId, list)
  }

  const kasbonByEmp = new Map<string, number>()
  for (const k of openKasbons) {
    kasbonByEmp.set(k.pegawaiId, (kasbonByEmp.get(k.pegawaiId) || 0) + Number(k.sisa))
  }

  const items = rows.map((row) => {
    const gajiPokok = Number(row.gajiPokok)
    const lembur = Number(row.lembur)
    const potongan = Number(row.potongan)
    const total = Number(row.total)
    const ringkasan = summarizeAttendanceForEmployee({
      workingDays,
      records: attByEmp.get(row.pegawaiId) || [],
      tglMasuk: row.pegawaiTglMasuk,
    })

    const slipText = buildWhatsappSlipText({
      namaPerusahaan: settings.nama_perusahaan,
      periode: row.periode,
      nama: row.pegawaiNama,
      jabatan: row.pegawaiJabatan,
      gajiPokok,
      lembur,
      potongan,
      total,
      status: row.status,
      ringkasan,
    })

    return {
      id: row.id,
      pegawaiId: row.pegawaiId,
      pegawaiNama: row.pegawaiNama,
      pegawaiJabatan: row.pegawaiJabatan,
      pegawaiHp: row.pegawaiHp,
      periode: row.periode,
      gajiPokok,
      lembur,
      potongan,
      total,
      status: row.status,
      sisaKasbon: Math.round((kasbonByEmp.get(row.pegawaiId) || 0) * 100) / 100,
      ringkasan,
      slipText,
      updatedAt: row.updatedAt,
    }
  })

  return {
    periode,
    namaPerusahaan: settings.nama_perusahaan,
    totalGaji: items.reduce((sum, item) => sum + item.total, 0),
    items,
  }
})
