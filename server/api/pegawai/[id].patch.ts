import { and, count, eq, ne } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'

const idSchema = z.string().uuid('ID pegawai tidak valid.')
const dateRegex = /^\d{4}-\d{2}-\d{2}$/

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable().transform(v => (v && v.length > 0 ? v : null))

const updatePegawaiSchema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(120).optional(),
  email: z.string().trim().email('Format email tidak valid.').transform(v => v.toLowerCase()).optional(),
  role: z.enum(['pemilik', 'pegawai']).optional(),
  nik: optionalText(32),
  hp: optionalText(32),
  alamat: optionalText(500),
  jabatan: optionalText(100),
  tglMasuk: z.string().regex(dateRegex, 'Tanggal masuk harus format YYYY-MM-DD.').optional(),
  gajiPokok: z.coerce.number().min(0).max(1_000_000_000).optional(),
  jatahCuti: z.coerce.number().int().min(0).max(60).optional(),
  kontakDarurat: optionalText(200),
  aktif: z.boolean().optional(),
})

export default defineEventHandler(async (event) => {
  await requirePemilik(event)

  const idParsed = idSchema.safeParse(getRouterParam(event, 'id'))
  if (!idParsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'ID pegawai tidak valid.' })
  }
  const id = idParsed.data

  const body = await readBody(event)
  const parsed = updatePegawaiSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Data perubahan pegawai tidak valid.',
    })
  }

  const db = requireDb()
  const [target] = await db
    .select()
    .from(schema.pegawai)
    .where(eq(schema.pegawai.id, id))
    .limit(1)

  if (!target) {
    throw createError({ statusCode: 404, statusMessage: 'Pegawai tidak ditemukan.' })
  }

  const data = parsed.data

  if (data.email && data.email !== target.email) {
    const [duplicate] = await db
      .select({ id: schema.pegawai.id })
      .from(schema.pegawai)
      .where(and(eq(schema.pegawai.email, data.email), ne(schema.pegawai.id, id)))
      .limit(1)

    if (duplicate) {
      throw createError({
        statusCode: 409,
        statusMessage: 'Email sudah terdaftar pada pegawai lain.',
      })
    }
  }

  const willLoseActiveOwner
    = target.role === 'pemilik'
      && target.aktif
      && (data.aktif === false || data.role === 'pegawai')

  if (willLoseActiveOwner) {
    const [ownerCountRow] = await db
      .select({ total: count() })
      .from(schema.pegawai)
      .where(and(eq(schema.pegawai.role, 'pemilik'), eq(schema.pegawai.aktif, true)))

    if ((ownerCountRow?.total ?? 0) <= 1) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Minimal harus ada satu Pemilik aktif.',
      })
    }
  }

  const updateValues: Partial<typeof schema.pegawai.$inferInsert> = {
    updatedAt: new Date(),
  }

  if (data.nama !== undefined) updateValues.nama = data.nama
  if (data.email !== undefined) updateValues.email = data.email
  if (data.role !== undefined) updateValues.role = data.role
  if (body.nik !== undefined) updateValues.nik = data.nik ?? null
  if (body.hp !== undefined) updateValues.hp = data.hp ?? null
  if (body.alamat !== undefined) updateValues.alamat = data.alamat ?? null
  if (body.jabatan !== undefined) updateValues.jabatan = data.jabatan ?? null
  if (data.tglMasuk !== undefined) updateValues.tglMasuk = data.tglMasuk
  if (data.gajiPokok !== undefined) updateValues.gajiPokok = data.gajiPokok.toFixed(2)
  if (data.jatahCuti !== undefined) updateValues.jatahCuti = data.jatahCuti
  if (body.kontakDarurat !== undefined) updateValues.kontakDarurat = data.kontakDarurat ?? null
  if (data.aktif !== undefined) updateValues.aktif = data.aktif

  const [updated] = await db
    .update(schema.pegawai)
    .set(updateValues)
    .where(eq(schema.pegawai.id, id))
    .returning()

  return {
    ...updated,
    gajiPokok: Number(updated!.gajiPokok),
  }
})
