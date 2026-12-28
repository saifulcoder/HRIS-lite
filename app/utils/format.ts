import type { ZonaWaktuCode } from '../../shared/utils/timezone'
import { getIanaTimeZone, normalizeZonaWaktu } from '../../shared/utils/timezone'

export function formatRupiah(amount: number | string | null | undefined): string {
  const value = Number(amount ?? 0)
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0)
}

export function getTodayDateString(zonaWaktu: ZonaWaktuCode = 'WIB', date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: getIanaTimeZone(zonaWaktu),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export function formatTanggalId(dateStr: string | null | undefined, withWeekday = false): string {
  if (!dateStr) return '-'
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return dateStr
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    ...(withWeekday ? { weekday: 'short' } : {}),
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dt)
}

export function formatJam(timeStr: string | null | undefined): string {
  if (!timeStr) return '--:--'
  return timeStr.slice(0, 5)
}

export function formatWaktu(
  isoOrDate: string | Date | null | undefined,
  zonaWaktu: string | null | undefined = 'WIB',
): string {
  if (!isoOrDate) return '-'
  const dt = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate
  if (Number.isNaN(dt.getTime())) return '-'
  const zona = normalizeZonaWaktu(zonaWaktu)
  const hhmm = new Intl.DateTimeFormat('id-ID', {
    timeZone: getIanaTimeZone(zona),
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(dt).replace(/\./g, ':')
  return `${hhmm} ${zona}`
}

export function formatWaktuWib(isoOrDate: string | Date | null | undefined): string {
  return formatWaktu(isoOrDate, 'WIB')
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

export function normalizeWhatsappPhone(hp: string | null | undefined): string | null {
  if (!hp) return null
  const digits = hp.replace(/\D/g, '')
  if (!digits) return null
  if (digits.startsWith('0')) return `62${digits.slice(1)}`
  if (digits.startsWith('62')) return digits
  return digits
}

export function buildWhatsappUrl(hp: string | null | undefined, text: string): string {
  const phone = normalizeWhatsappPhone(hp)
  const encoded = encodeURIComponent(text)
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`
}

export function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    hadir: 'Hadir',
    terlambat: 'Terlambat',
    izin: 'Izin',
    sakit: 'Sakit',
    cuti: 'Cuti',
    alpha: 'Alpha',
    libur: 'Libur',
    menunggu: 'Menunggu',
    disetujui: 'Disetujui',
    ditolak: 'Ditolak',
  }
  return labels[status] || status
}

export function statusBadgeClass(status: string): string {
  const classes: Record<string, string> = {
    hadir: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    terlambat: 'bg-amber-100 text-amber-800 border-amber-200',
    izin: 'bg-sky-100 text-sky-800 border-sky-200',
    sakit: 'bg-purple-100 text-purple-800 border-purple-200',
    cuti: 'bg-teal-100 text-teal-800 border-teal-200',
    alpha: 'bg-red-100 text-red-800 border-red-200',
    libur: 'bg-slate-100 text-slate-700 border-slate-200',
    menunggu: 'bg-amber-100 text-amber-800 border-amber-200',
    disetujui: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    ditolak: 'bg-red-100 text-red-800 border-red-200',
  }
  return classes[status] || 'bg-secondary text-secondary-foreground border-border'
}

export function getApiErrorMessage(err: any, fallback = 'Terjadi kesalahan. Silakan coba lagi.'): string {
  return err?.data?.statusMessage || err?.data?.message || err?.statusMessage || fallback
}

export function getCurrentPositionAsync(timeoutMs = 12_000): Promise<{ lat: number, lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Browser/perangkat ini tidak mendukung GPS.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      pos => resolve({
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      }),
      (geoErr) => {
        if (geoErr.code === 1) {
          reject(new Error('Izin lokasi ditolak. Aktifkan izin GPS pada browser untuk absen.'))
        }
        else if (geoErr.code === 2) {
          reject(new Error('Lokasi GPS tidak tersedia. Pastikan GPS perangkat menyala.'))
        }
        else {
          reject(new Error('Waktu tunggu GPS habis. Coba lagi di tempat dengan sinyal lebih baik.'))
        }
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      },
    )
  })
}
