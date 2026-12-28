import { enumerateDates, getMonthDateRange } from './time'

export function getWorkingDaysInMonth(
  monthStr: string,
  holidayDates: Set<string>,
  maxDateExclusive?: string,
): string[] {
  const { start, end } = getMonthDateRange(monthStr)
  return enumerateDates(start, end).filter((dateStr) => {
    if (maxDateExclusive && dateStr >= maxDateExclusive) return false
    if (holidayDates.has(dateStr)) return false
    const [y = 0, m = 1, d = 1] = dateStr.split('-').map(Number)
    const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
    return dayOfWeek !== 0 // Exclude Sundays
  })
}

export interface AttendanceSummary {
  hadir: number
  terlambat: number
  izin: number
  sakit: number
  cuti: number
  alpha: number
  luarRadius: number
  totalHariKerja: number
}

export function summarizeAttendanceForEmployee(params: {
  workingDays: string[]
  records: Array<{ tanggal: string, status: string, diLuarRadius: boolean }>
  tglMasuk: string
}): AttendanceSummary {
  const { workingDays, records, tglMasuk } = params
  const recordMap = new Map<string, { tanggal: string, status: string, diLuarRadius: boolean }>()

  let hadir = 0
  let terlambat = 0
  let izin = 0
  let sakit = 0
  let cuti = 0
  let alpha = 0
  let luarRadius = 0

  for (const rec of records) {
    recordMap.set(rec.tanggal, rec)
    if (rec.diLuarRadius) luarRadius += 1
    if (rec.status === 'hadir') hadir += 1
    else if (rec.status === 'terlambat') terlambat += 1
    else if (rec.status === 'izin') izin += 1
    else if (rec.status === 'sakit') sakit += 1
    else if (rec.status === 'cuti') cuti += 1
    else if (rec.status === 'alpha') alpha += 1
  }

  const eligibleWorkingDays = workingDays.filter(d => d >= tglMasuk)
  for (const d of eligibleWorkingDays) {
    if (!recordMap.has(d)) {
      alpha += 1
    }
  }

  return {
    hadir,
    terlambat,
    izin,
    sakit,
    cuti,
    alpha,
    luarRadius,
    totalHariKerja: eligibleWorkingDays.length,
  }
}

export interface KasbonDeductionItem {
  id: string
  potong: number
  sisaBaru: number
}

export function computeKasbonDeductionPlan(
  openKasbons: Array<{ id: string, sisa: number }>,
  targetDeduction: number,
): KasbonDeductionItem[] {
  let remaining = Math.max(0, Number.isFinite(targetDeduction) ? targetDeduction : 0)
  const plan: KasbonDeductionItem[] = []

  for (const item of openKasbons) {
    if (remaining <= 0) break
    const currentSisa = Math.max(0, Number.isFinite(item.sisa) ? item.sisa : 0)
    if (currentSisa <= 0) continue

    const potong = Math.round(Math.min(currentSisa, remaining) * 100) / 100
    const sisaBaru = Math.round((currentSisa - potong) * 100) / 100
    plan.push({ id: item.id, potong, sisaBaru })
    remaining = Math.round((remaining - potong) * 100) / 100
  }

  return plan
}

export function formatPeriodeId(periode: string): string {
  const [yStr, mStr] = periode.split('-')
  const y = Number(yStr)
  const m = Number(mStr)
  if (!y || !m) return periode
  const dt = new Date(Date.UTC(y, m - 1, 15))
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    month: 'long',
    year: 'numeric',
  }).format(dt)
}

function fmtRp(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0)
}

export function buildWhatsappSlipText(params: {
  namaPerusahaan: string
  periode: string
  nama: string
  jabatan?: string | null
  gajiPokok: number
  lembur: number
  potongan: number
  total: number
  status: string
  ringkasan?: {
    hadir: number
    terlambat: number
    izin: number
    sakit: number
    cuti: number
    alpha: number
  }
}): string {
  const lines = [
    `*SLIP GAJI — ${params.namaPerusahaan}*`,
    `Periode: ${formatPeriodeId(params.periode)}`,
    `Nama: ${params.nama}${params.jabatan ? ` (${params.jabatan})` : ''}`,
    `Status: ${params.status.toUpperCase()}`,
    '',
  ]

  if (params.ringkasan) {
    const r = params.ringkasan
    lines.push(
      `Kehadiran: Hadir ${r.hadir} | Telat ${r.terlambat} | Izin/Sakit/Cuti ${r.izin + r.sakit + r.cuti} | Alpha ${r.alpha}`,
      '',
    )
  }

  lines.push(
    `Gaji Pokok : ${fmtRp(params.gajiPokok)}`,
    `+ Lembur   : ${fmtRp(params.lembur)}`,
    `- Potongan : ${fmtRp(params.potongan)}`,
    '----------------------',
    `*Total Diterima: ${fmtRp(params.total)}*`,
  )

  return lines.join('\n')
}
