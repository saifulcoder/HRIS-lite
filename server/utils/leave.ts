import { and, eq, gte, inArray, lte } from 'drizzle-orm'
import type { Database } from '../database'
import { schema } from '../database'

type SelectableDb = Pick<Database, 'select'>

export interface LeaveUsage {
  disetujui: number
  menunggu: number
}

export async function getLeaveUsageByEmployee(
  db: SelectableDb,
  year: number,
  pegawaiId?: string,
): Promise<Map<string, LeaveUsage>> {
  const conditions = [
    eq(schema.izin.jenis, 'cuti'),
    inArray(schema.izin.status, ['disetujui', 'menunggu']),
    gte(schema.izin.dari, `${year}-01-01`),
    lte(schema.izin.dari, `${year}-12-31`),
  ]

  if (pegawaiId) {
    conditions.push(eq(schema.izin.pegawaiId, pegawaiId))
  }

  const rows = await db
    .select({
      pegawaiId: schema.izin.pegawaiId,
      status: schema.izin.status,
      jumlahHari: schema.izin.jumlahHari,
    })
    .from(schema.izin)
    .where(and(...conditions))

  const map = new Map<string, LeaveUsage>()
  for (const row of rows) {
    const current = map.get(row.pegawaiId) || { disetujui: 0, menunggu: 0 }
    if (row.status === 'disetujui') current.disetujui += row.jumlahHari
    if (row.status === 'menunggu') current.menunggu += row.jumlahHari
    map.set(row.pegawaiId, current)
  }

  return map
}
