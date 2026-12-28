import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, hasDatabaseUrl, schema } from '../../database'

const devLoginSchema = z.object({
  email: z.string().email().transform(val => val.trim().toLowerCase()),
  role: z.enum(['pemilik', 'pegawai']).optional(),
})

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  if (!import.meta.dev || !config.devAuth) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Not Found',
    })
  }

  const body = await readBody(event)
  const parsed = devLoginSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Email tidak valid.',
    })
  }

  const { email, role = 'pemilik' } = parsed.data

  if (hasDatabaseUrl()) {
    const db = getDb()
    const [employee] = await db
      .select()
      .from(schema.pegawai)
      .where(eq(schema.pegawai.email, email))
      .limit(1)

    if (!employee) {
      throw createError({
        statusCode: 403,
        statusMessage: `Email ${email} belum terdaftar di tabel pegawai.`,
      })
    }

    if (!employee.aktif) {
      throw createError({
        statusCode: 403,
        statusMessage: 'Akun pegawai berstatus nonaktif.',
      })
    }

    await setUserSession(event, {
      user: {
        pegawaiId: employee.id,
        nama: employee.nama,
        email: employee.email,
        role: employee.role,
        jabatan: employee.jabatan,
        avatar: null,
      },
      loggedInAt: Date.now(),
    })

    return { ok: true, mode: 'database' as const }
  }

  // Fallback mock session strictly for local dev UI preview before DATABASE_URL is configured
  const isOwner = role === 'pemilik'
  await setUserSession(event, {
    user: {
      pegawaiId: isOwner
        ? '00000000-0000-0000-0000-000000000001'
        : '00000000-0000-0000-0000-000000000002',
      nama: isOwner ? 'Pemilik (Demo Lokal)' : 'Pegawai (Demo Lokal)',
      email,
      role,
      jabatan: isOwner ? 'Pemilik' : 'Staf Operasional',
      avatar: null,
    },
    loggedInAt: Date.now(),
  })

  return { ok: true, mode: 'mock' as const }
})
