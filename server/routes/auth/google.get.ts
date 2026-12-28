import { eq } from 'drizzle-orm'
import { sendRedirect } from 'nuxt/server'
import { getDb, schema } from '../../database'

export default defineOAuthGoogleEventHandler({
  config: {
    scope: ['email', 'profile'],
  },
  async onSuccess(event, { user }) {
    const email = user?.email?.trim().toLowerCase()
    if (!email) {
      return sendRedirect(event, '/login?error=oauth_failed')
    }

    try {
      const db = getDb()
      const [employee] = await db
        .select()
        .from(schema.pegawai)
        .where(eq(schema.pegawai.email, email))
        .limit(1)

      if (!employee) {
        return sendRedirect(event, '/login?error=unregistered')
      }

      if (!employee.aktif) {
        return sendRedirect(event, '/login?error=inactive')
      }

      await setUserSession(event, {
        user: {
          pegawaiId: employee.id,
          nama: employee.nama,
          email: employee.email,
          role: employee.role,
          jabatan: employee.jabatan,
          avatar: user.picture ?? null,
        },
        loggedInAt: Date.now(),
      })

      return sendRedirect(event, '/')
    }
    catch (error) {
      console.error('Google OAuth login error:', error)
      return sendRedirect(event, '/login?error=oauth_failed')
    }
  },
  onError(event, error) {
    console.error('Google OAuth error:', error)
    return sendRedirect(event, '/login?error=oauth_failed')
  },
})
