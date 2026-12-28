import { and, asc, eq, gt } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'
import { computeKasbonDeductionPlan } from '../../utils/payroll'

const idSchema = z.string().uuid('ID gaji tidak valid.')
const updateGajiSchema = z.object({
  lembur: z.coerce.number().min(0).max(1_000_000_000).optional(),
  potongan: z.coerce.number().min(0).max(1_000_000_000).optional(),
  status: z.enum(['draf', 'final', 'dibayar']).optional(),
  potongKasbonOtomatis: z.boolean().optional(),
})

export default defineEventHandler(async (event) => {
  await requirePemilik(event)

  const idParsed = idSchema.safeParse(getRouterParam(event, 'id'))
  if (!idParsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'ID gaji tidak valid.' })
  }
  const id = idParsed.data

  const body = await readBody(event)
  const parsed = updateGajiSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Data gaji tidak valid.',
    })
  }

  const data = parsed.data
  const db = requireDb()

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(schema.gaji)
      .where(eq(schema.gaji.id, id))
      .limit(1)

    if (!row) {
      throw createError({ statusCode: 404, statusMessage: 'Slip gaji tidak ditemukan.' })
    }

    if (row.status !== 'draf' && data.status === 'draf') {
      throw createError({
        statusCode: 409,
        statusMessage: 'Slip gaji yang sudah final atau dibayar tidak dapat dikembalikan ke draf.',
      })
    }

    if (row.status !== 'draf' && (data.lembur !== undefined || data.potongan !== undefined)) {
      throw createError({
        statusCode: 409,
        statusMessage: 'Nominal lembur/potongan hanya dapat diubah saat status masih draf.',
      })
    }

    const nextGajiPokok = Number(row.gajiPokok)
    const nextLembur = data.lembur ?? Number(row.lembur)
    const nextPotongan = data.potongan ?? Number(row.potongan)
    const nextTotal = Math.max(0, nextGajiPokok + nextLembur - nextPotongan)
    const nextStatus = data.status ?? row.status

    let kasbonDipotong = 0
    const isFinalizingFromDraft
      = row.status === 'draf'
        && (nextStatus === 'final' || nextStatus === 'dibayar')
        && data.potongKasbonOtomatis !== false
        && nextPotongan > 0

    if (isFinalizingFromDraft) {
      const openKasbons = await tx
        .select({ id: schema.kasbon.id, sisa: schema.kasbon.sisa })
        .from(schema.kasbon)
        .where(
          and(
            eq(schema.kasbon.pegawaiId, row.pegawaiId),
            gt(schema.kasbon.sisa, '0'),
          ),
        )
        .orderBy(asc(schema.kasbon.tanggal), asc(schema.kasbon.createdAt))

      const plan = computeKasbonDeductionPlan(
        openKasbons.map(k => ({ id: k.id, sisa: Number(k.sisa) })),
        nextPotongan,
      )

      for (const step of plan) {
        await tx
          .update(schema.kasbon)
          .set({
            sisa: step.sisaBaru.toFixed(2),
            updatedAt: new Date(),
          })
          .where(eq(schema.kasbon.id, step.id))
        kasbonDipotong += step.potong
      }
      kasbonDipotong = Math.round(kasbonDipotong * 100) / 100
    }

    const [updated] = await tx
      .update(schema.gaji)
      .set({
        lembur: nextLembur.toFixed(2),
        potongan: nextPotongan.toFixed(2),
        total: nextTotal.toFixed(2),
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(schema.gaji.id, id))
      .returning()

    return {
      ...updated!,
      gajiPokok: Number(updated!.gajiPokok),
      lembur: Number(updated!.lembur),
      potongan: Number(updated!.potongan),
      total: Number(updated!.total),
      kasbonDipotong,
    }
  })
})
