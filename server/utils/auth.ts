import type { H3Event } from 'h3'
import type { User } from '#auth-utils'

export async function requireAuthUser(event: H3Event): Promise<User> {
  const session = await requireUserSession(event)
  if (!session.user?.pegawaiId) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Sesi tidak valid. Silakan login kembali.',
    })
  }
  return session.user
}

export async function requirePemilik(event: H3Event): Promise<User> {
  const user = await requireAuthUser(event)
  if (user.role !== 'pemilik') {
    throw createError({
      statusCode: 403,
      statusMessage: 'Akses khusus Pemilik',
    })
  }
  return user
}
