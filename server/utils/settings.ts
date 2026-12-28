import type { ZonaWaktuCode } from '../../shared/utils/timezone'
import { normalizeZonaWaktu } from '../../shared/utils/timezone'
import type { Database } from '../database'
import { schema } from '../database'
import { timeToMinutes } from './time'

export interface AppSettings {
  nama_perusahaan: string
  zona_waktu: ZonaWaktuCode
  jam_masuk: string
  jam_pulang: string
  toleransi_telat_menit: number
  kantor_lat: number
  kantor_lng: number
  kantor_radius_meter: number
  tarif_lembur_mode: 'rumus_173' | 'flat'
  tarif_lembur_per_jam: number
}

export const DEFAULT_SETTINGS: AppSettings = {
  nama_perusahaan: 'HRIS Lite',
  zona_waktu: 'WIB',
  jam_masuk: '08:00',
  jam_pulang: '17:00',
  toleransi_telat_menit: 15,
  kantor_lat: -6.2,
  kantor_lng: 106.816666,
  kantor_radius_meter: 150,
  tarif_lembur_mode: 'rumus_173',
  tarif_lembur_per_jam: 25000,
}

type SelectableDb = Pick<Database, 'select'>

function parseNum(value: string | undefined, fallback: number): number {
  if (value === undefined || value === '') return fallback
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

export async function getAppSettings(db: SelectableDb): Promise<AppSettings> {
  const rows = await db.select().from(schema.pengaturan)
  const map = new Map<string, string>()
  for (const row of rows) {
    map.set(row.kunci, row.nilai)
  }

  const mode = map.get('tarif_lembur_mode')

  return {
    nama_perusahaan: map.get('nama_perusahaan') || DEFAULT_SETTINGS.nama_perusahaan,
    zona_waktu: normalizeZonaWaktu(map.get('zona_waktu')),
    jam_masuk: map.get('jam_masuk') || DEFAULT_SETTINGS.jam_masuk,
    jam_pulang: map.get('jam_pulang') || DEFAULT_SETTINGS.jam_pulang,
    toleransi_telat_menit: Math.max(0, Math.round(parseNum(map.get('toleransi_telat_menit'), DEFAULT_SETTINGS.toleransi_telat_menit))),
    kantor_lat: parseNum(map.get('kantor_lat'), DEFAULT_SETTINGS.kantor_lat),
    kantor_lng: parseNum(map.get('kantor_lng'), DEFAULT_SETTINGS.kantor_lng),
    kantor_radius_meter: Math.max(10, Math.round(parseNum(map.get('kantor_radius_meter'), DEFAULT_SETTINGS.kantor_radius_meter))),
    tarif_lembur_mode: mode === 'flat' ? 'flat' : 'rumus_173',
    tarif_lembur_per_jam: Math.max(0, parseNum(map.get('tarif_lembur_per_jam'), DEFAULT_SETTINGS.tarif_lembur_per_jam)),
  }
}

export function determineAttendanceStatus(
  jamMasukHHmm: string,
  settings: Pick<AppSettings, 'jam_masuk' | 'toleransi_telat_menit'>,
): 'hadir' | 'terlambat' {
  const actual = timeToMinutes(jamMasukHHmm)
  const deadline = timeToMinutes(settings.jam_masuk) + settings.toleransi_telat_menit
  return actual > deadline ? 'terlambat' : 'hadir'
}
