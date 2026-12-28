export type ZonaWaktuCode = 'WIB' | 'WITA' | 'WIT'

export interface ZonaWaktuInfo {
  code: ZonaWaktuCode
  iana: string
  offset: string
  label: string
}

export const ZONA_WAKTU_MAP: Record<ZonaWaktuCode, ZonaWaktuInfo> = {
  WIB: {
    code: 'WIB',
    iana: 'Asia/Jakarta',
    offset: 'UTC+7',
    label: 'WIB (UTC+7 — Waktu Indonesia Barat)',
  },
  WITA: {
    code: 'WITA',
    iana: 'Asia/Makassar',
    offset: 'UTC+8',
    label: 'WITA (UTC+8 — Waktu Indonesia Tengah)',
  },
  WIT: {
    code: 'WIT',
    iana: 'Asia/Jayapura',
    offset: 'UTC+9',
    label: 'WIT (UTC+9 — Waktu Indonesia Timur)',
  },
}

export const ZONA_WAKTU_OPTIONS: ZonaWaktuInfo[] = [
  ZONA_WAKTU_MAP.WIB,
  ZONA_WAKTU_MAP.WITA,
  ZONA_WAKTU_MAP.WIT,
]

export function normalizeZonaWaktu(val: string | null | undefined): ZonaWaktuCode {
  if (val === 'WITA' || val === 'WIT' || val === 'WIB') {
    return val
  }
  return 'WIB'
}

export function getIanaTimeZone(code: string | null | undefined): string {
  return ZONA_WAKTU_MAP[normalizeZonaWaktu(code)].iana
}
