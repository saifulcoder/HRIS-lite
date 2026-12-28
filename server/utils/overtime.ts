import type { AppSettings } from './settings'
import { timeToMinutes } from './time'

export function calculateOvertimeHours(mulaiHHmm: string, selesaiHHmm: string): number {
  const diffMinutes = timeToMinutes(selesaiHHmm) - timeToMinutes(mulaiHHmm)
  if (diffMinutes <= 0) return 0
  return Math.round((diffMinutes / 60) * 100) / 100
}

export function calculateOvertimePay(
  jam: number,
  gajiPokok: number,
  settings: Pick<AppSettings, 'tarif_lembur_mode' | 'tarif_lembur_per_jam'>,
): number {
  if (!Number.isFinite(jam) || jam <= 0) return 0

  if (settings.tarif_lembur_mode === 'flat') {
    return Math.round(jam * Math.max(0, settings.tarif_lembur_per_jam))
  }

  // Acuan resmi hari kerja: 1/173 upah sebulan, jam ke-1 1.5x, jam berikutnya 2x
  const safeSalary = Math.max(0, Number.isFinite(gajiPokok) ? gajiPokok : 0)
  const upahPerJam = safeSalary / 173
  const jamPertama = Math.min(jam, 1)
  const jamBerikutnya = Math.max(0, jam - 1)
  return Math.round((jamPertama * 1.5 + jamBerikutnya * 2) * upahPerJam)
}
