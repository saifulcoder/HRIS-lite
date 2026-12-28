import { and, eq, gt, gte, lte } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'
import { calculateOvertimePay } from '../../utils/overtime'
import { getAppSettings } from '../../utils/settings'
import { getMonthDateRange } from '../../utils/time'

const generateSchema = z.object({
  periode: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, 'Format periode harus YYYY-MM.'),
})

export default defineEventHandler(async (event) => {
  await requirePemilik(event)
  const body = await readBody(event)
  const parsed = generateSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Periode tidak valid.',
    })
  }

  const { periode } = parsed.data
  const { start, end } = getMonthDateRange(periode)
  const db = requireDb()

  return db.transaction(async (tx) => {
    const [settings, employees, overtimeRows, openKasbons, existingGaji] = await Promise.all([
      getAppSettings(tx),
      tx.select().from(schema.pegawai).where(eq(schema.pegawai.aktif, true)),
      tx
        .select()
        .from(schema.lembur)
        .where(
          and(
            eq(schema.lembur.status, 'disetujui'),
            gte(schema.lembur.tanggal, start),
            lte(schema.lembur.tanggal, end),
          ),
        ),
      tx.select().from(schema.kasbon).where(gt(schema.kasbon.sisa, '0')),
      tx.select().from(schema.gaji).where(eq(schema.gaji.periode, periode)),
    ])

    const existingMap = new Map(existingGaji.map(row => [row.pegawaiId, row]))
    const overtimeByEmp = new Map<string, typeof overtimeRows>()
    for (const ot of overtimeRows) {
      const list = overtimeByEmp.get(ot.pegawaiId) || []
      list.push(ot)
      overtimeByEmp.set(ot.pegawaiId, list)
    }

    const kasbonTotalByEmp = new Map<string, number>()
    for (const kb of openKasbons) {
      kasbonTotalByEmp.set(kb.pegawaiId, (kasbonTotalByEmp.get(kb.pegawaiId) || 0) + Number(kb.sisa))
    }

    let generatedCount = 0
    let skippedFinalCount = 0

    for (const emp of employees) {
      const existing = existingMap.get(emp.id)
      if (existing && existing.status !== 'draf') {
        skippedFinalCount += 1
        continue
      }

      const gajiPokok = Number(emp.gajiPokok)
      const ots = overtimeByEmp.get(emp.id) || []
      const lemburUpah = ots.reduce(
        (sum, item) => sum + calculateOvertimePay(Number(item.jam), gajiPokok, settings),
        0,
      )
      const openKasbonTotal = Math.round((kasbonTotalByEmp.get(emp.id) || 0) * 100) / 100
      const gross = gajiPokok + lemburUpah
      const potongan = Math.min(gross, openKasbonTotal)
      const total = Math.max(0, gross - potongan)

      await tx
        .insert(schema.gaji)
        .values({
          pegawaiId: emp.id,
          periode,
          gajiPokok: gajiPokok.toFixed(2),
          lembur: lemburUpah.toFixed(2),
          potongan: potongan.toFixed(2),
          total: total.toFixed(2),
          status: 'draf',
        })
        .onConflictDoUpdate({
          target: [schema.gaji.pegawaiId, schema.gaji.periode],
          set: {
            gajiPokok: gajiPokok.toFixed(2),
            lembur: lemburUpah.toFixed(2),
            potongan: potongan.toFixed(2),
            total: total.toFixed(2),
            updatedAt: new Date(),
          },
        })

      generatedCount += 1
    }

    return {
      periode,
      generatedCount,
      skippedFinalCount,
    }
  })
})
