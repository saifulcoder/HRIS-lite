import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireDb, schema } from '../../database'
import { requirePemilik } from '../../utils/auth'

const dateRegex = /^\d{4}-\d{2}-\d{2}$/

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable().transform(v => (v && v.length > 0 ? v : null))

const createPegawaiSchema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(120),
  email: z.string().trim().email('Format email tidak valid.').transform(v => v.toLowerCase()),
  role: z.enum(['pemilik', 'pegawai']).default('pegawai'),
  nik: optionalText(32),
  hp: optionalText(32),
  alamat: optionalText(500),
  jabatan: optionalText(100),
  tglMasuk: z.string().regex(dateRegex, 'Tanggal masuk harus format YYYY-MM-DD.'),
  gajiPokok: z.coerce.number().min(0, 'Gaji pokok tidak boleh negatif.').max(1_000_000_000).default(0),
  jatahCuti: z.coerce.number().int().min(0).max(60).default(12),
  kontakDarurat: optionalText(200),
  aktif: z.boolean().default(true),
})

export default defineEventHandler(async (event) => {
  await requirePemilik(event)
  const body = await readBody(event)
  const parsed = createPegawaiSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Data pegawai tidak valid.',
    })
  }

  const db = requireDb()
  const data = parsed.data

  const [existing] = await db
    .select({ id: schema.pegawai.id })
    .from(schema.pegawai)
    .where(eq(schema.pegawai.email, data.email))
    .limit(1)

  if (existing) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Email sudah terdaftar pada pegawai lain.',
    })
  }

  const [created] = await db
    .insert(schema.pegawai)
    .values({
      nama: data.nama,
      email: data.email,
      role: data.role,
      nik: data.nik,
      hp: data.hp,
      alamat: data.alamat,
      jabatan: data.jabatan,
      tglMasuk: data.tglMasuk,
      gajiPokok: data.gajiPokok.toFixed(2),
      jatahCuti: data.jatahCuti,
      kontakDarurat: data.kontakDarurat,
      aktif: data.aktif,
    })
    .returning()

  setResponseStatus(event, 201)
  return {
    ...created,
    gajiPokok: Number(created!.gajiPokok),
  }
})
