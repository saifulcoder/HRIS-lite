declare module '#auth-utils' {
  interface User {
    pegawaiId: string
    nama: string
    email: string
    role: 'pemilik' | 'pegawai'
    jabatan: string | null
    avatar: string | null
  }

  interface UserSession {
    user?: User
    loggedInAt?: number
  }
}

export {}
