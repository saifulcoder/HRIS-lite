import type { ZonaWaktuCode } from '../../shared/utils/timezone'
import { getIanaTimeZone, normalizeZonaWaktu } from '../../shared/utils/timezone'

export function getServerDateString(zona: ZonaWaktuCode = 'WIB', date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: getIanaTimeZone(zona),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export function getServerYear(zona: ZonaWaktuCode = 'WIB', date: Date = new Date()): number {
  return Number(getServerDateString(zona, date).slice(0, 4))
}

export function getServerMonthString(zona: ZonaWaktuCode = 'WIB', date: Date = new Date()): string {
  return getServerDateString(zona, date).slice(0, 7)
}

export function getServerTimeString(
  zona: ZonaWaktuCode = 'WIB',
  date: Date = new Date(),
  withSeconds = false,
): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: getIanaTimeZone(zona),
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
    hour12: false,
  }).formatToParts(date)

  const get = (type: string) => parts.find(p => p.type === type)?.value || '00'
  return withSeconds
    ? `${get('hour')}:${get('minute')}:${get('second')}`
    : `${get('hour')}:${get('minute')}`
}

export function getServerDateTimeInfo(zona: ZonaWaktuCode = 'WIB', date: Date = new Date()) {
  const zonaWaktu = normalizeZonaWaktu(zona)
  return {
    zonaWaktu,
    timeZone: getIanaTimeZone(zonaWaktu),
    date: getServerDateString(zonaWaktu, date),
    time: getServerTimeString(zonaWaktu, date),
    timeFull: getServerTimeString(zonaWaktu, date, true),
    iso: date.toISOString(),
  }
}

// Legacy WIB aliases kept for compatibility
export function getJakartaDateString(date: Date = new Date()): string {
  return getServerDateString('WIB', date)
}

export function getJakartaYear(date: Date = new Date()): number {
  return getServerYear('WIB', date)
}

export function getJakartaMonthString(date: Date = new Date()): string {
  return getServerMonthString('WIB', date)
}

export function getJakartaTimeString(date: Date = new Date(), withSeconds = false): string {
  return getServerTimeString('WIB', date, withSeconds)
}

export function getJakartaDateTimeInfo(date: Date = new Date()) {
  const info = getServerDateTimeInfo('WIB', date)
  return {
    ...info,
    dateWib: info.date,
    timeWib: info.time,
    timeFullWib: info.timeFull,
  }
}

export function formatTimeHHmm(timeStr: string | null | undefined): string | null {
  if (!timeStr) return null
  return timeStr.slice(0, 5)
}

export function timeToMinutes(timeStr: string): number {
  const [hStr = '0', mStr = '0'] = timeStr.split(':')
  return Number(hStr) * 60 + Number(mStr)
}

export function enumerateDates(start: string, end: string): string[] {
  const [sy, sm, sd] = start.split('-').map(Number)
  const [ey, em, ed] = end.split('-').map(Number)
  if (!sy || !sm || !sd || !ey || !em || !ed) return []

  const startUtc = Date.UTC(sy, sm - 1, sd)
  const endUtc = Date.UTC(ey, em - 1, ed)
  if (endUtc < startUtc) return []

  const dates: string[] = []
  const oneDayMs = 86_400_000
  for (let ms = startUtc; ms <= endUtc; ms += oneDayMs) {
    const d = new Date(ms)
    const y = d.getUTCFullYear()
    const m = String(d.getUTCMonth() + 1).padStart(2, '0')
    const day = String(d.getUTCDate()).padStart(2, '0')
    dates.push(`${y}-${m}-${day}`)
  }
  return dates
}

export function getMonthDateRange(monthStr: string): { start: string, end: string } {
  const [yStr, mStr] = monthStr.split('-')
  const year = Number(yStr)
  const month = Number(mStr)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return {
    start: `${yStr}-${mStr}-01`,
    end: `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`,
  }
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const earthRadiusMeters = 6_371_000
  const toRad = (deg: number) => (deg * Math.PI) / 180

  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)

  const a
    = Math.sin(dLat / 2) * Math.sin(dLat / 2)
      + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(earthRadiusMeters * c)
}
