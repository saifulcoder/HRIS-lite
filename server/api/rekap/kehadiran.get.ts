import { and, asc, eq, gte, lte } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { calculateOvertimePay } from '../../utils/overtime'
import { getWorkingDaysInMonth, summarizeAttendanceForEmployee } from '../../utils/payroll'
import { getAppSettings } from '../../utils/settings'
import { getMonthDateRange, getServerDateString, getServerMonthString } from '../../utils/time'

const querySchema = z.object({
  bulan: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/).optional(),
})

export default defineEventHandler(async (event) => {
  const user = await requireAuthUser(event)
  const parsed = querySchema.safeParse(getQuery(event))
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Parameter bulan tidak valid.',
    })
  }

  const db = requireDb()
  const settings = await getAppSettings(db)

  const bulan = parsed.data.bulan || getServerMonthString(settings.zona_waktu)
  const { start, end } = getMonthDateRange(bulan)
  const todayStr = getServerDateString(settings.zona_waktu)
  const currentMonth = todayStr.slice(0, 7)

  const maxDateExclusive = bulan === currentMonth
    ? todayStr
    : bulan > currentMonth
      ? start
      : undefined

  const holidays = await db
    .select()
    .from(schema.libur)
    .where(and(gte(schema.libur.tanggal, start), lte(schema.libur.tanggal, end)))
    .orderBy(asc(schema.libur.tanggal))

  const holidaySet = new Set(holidays.map(h => h.tanggal))
  const workingDays = getWorkingDaysInMonth(bulan, holidaySet, maxDateExclusive)

  const attendanceConditions = [
    gte(schema.kehadiran.tanggal, start),
    lte(schema.kehadiran.tanggal, end),
  ]
  const overtimeConditions = [
    eq(schema.lembur.status, 'disetujui'),
    gte(schema.lembur.tanggal, start),
    lte(schema.lembur.tanggal, end),
  ]

  if (user.role !== 'pemilik') {
    attendanceConditions.push(eq(schema.kehadiran.pegawaiId, user.pegawaiId))
    overtimeConditions.push(eq(schema.lembur.pegawaiId, user.pegawaiId))
  }

  const [allEmployees, attendanceRows, overtimeRows] = await Promise.all([
    user.role === 'pemilik'
      ? db.select().from(schema.pegawai).orderBy(asc(schema.pegawai.nama))
      : db.select().from(schema.pegawai).where(eq(schema.pegawai.id, user.pegawaiId)),
    db.select().from(schema.kehadiran).where(and(...attendanceConditions)),
    db.select().from(schema.lembur).where(and(...overtimeConditions)),
  ])

  const attendanceByEmp = new Map<string, typeof attendanceRows>()
  for (const row of attendanceRows) {
    const list = attendanceByEmp.get(row.pegawaiId) || []
    list.push(row)
    attendanceByEmp.set(row.pegawaiId, list)
  }

  const overtimeByEmp = new Map<string, typeof overtimeRows>()
  for (const row of overtimeRows) {
    const list = overtimeByEmp.get(row.pegawaiId) || []
    list.push(row)
    overtimeByEmp.set(row.pegawaiId, list)
  }

  const employeesToInclude = allEmployees.filter(emp =>
    emp.aktif || attendanceByEmp.has(emp.id) || overtimeByEmp.has(emp.id),
  )

  const items = employeesToInclude.map((emp) => {
    const records = attendanceByEmp.get(emp.id) || []
    const ots = overtimeByEmp.get(emp.id) || []
    const gajiPokok = Number(emp.gajiPokok)

    const summary = summarizeAttendanceForEmployee({
      workingDays,
      records,
      tglMasuk: emp.tglMasuk,
    })

    const totalJamLembur = Math.round(
      ots.reduce((sum, item) => sum + Number(item.jam), 0) * 100,
    ) / 100

    const totalUpahLembur = ots.reduce(
      (sum, item) => sum + calculateOvertimePay(Number(item.jam), gajiPokok, settings),
      0,
    )

    return {
      pegawaiId: emp.id,
      nama: emp.nama,
      jabatan: emp.jabatan,
      aktif: emp.aktif,
      ...summary,
      totalJamLembur,
      totalUpahLembur,
    }
  })

  return {
    bulan,
    totalHariKerja: workingDays.length,
    hariLibur: holidays,
    items,
  }
})
