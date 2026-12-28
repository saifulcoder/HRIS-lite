<script setup lang="ts">
import { AlertCircle, ShieldCheck } from 'lucide-vue-next'

definePageMeta({
  layout: 'auth',
})

const route = useRoute()
const { fetch: refreshSession } = useUserSession()

const isDev = import.meta.dev
const showDevForm = ref(false)
const devEmail = ref('pemilik@contoh.com')
const devLoading = ref<string | null>(null)
const devError = ref('')

const errorMessage = computed(() => {
  switch (route.query.error) {
    case 'unregistered':
      return 'Email Google Anda belum terdaftar di data pegawai. Hubungi Pemilik untuk didaftarkan.'
    case 'inactive':
      return 'Akun pegawai Anda sedang nonaktif. Hubungi Pemilik jika ini sebuah kekeliruan.'
    case 'oauth_failed':
      return 'Gagal masuk dengan Google. Periksa konfigurasi OAuth atau coba lagi beberapa saat.'
    default:
      return ''
  }
})

async function handleDevLogin(role: 'pemilik' | 'pegawai') {
  devError.value = ''
  devLoading.value = role
  try {
    await $fetch('/api/auth/dev-login', {
      method: 'POST',
      body: {
        email: devEmail.value || (role === 'pemilik' ? 'pemilik@contoh.com' : 'pegawai@contoh.com'),
        role,
      },
    })
    await refreshSession()
    await navigateTo('/')
  }
  catch (err: any) {
    devError.value = err?.data?.statusMessage || 'Gagal melakukan login mode dev.'
  }
  finally {
    devLoading.value = null
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col items-center text-center space-y-2">
      <img
        src="/logo-mark.svg"
        alt="HRIS Lite"
        class="h-16 w-16 rounded-2xl shadow-sm"
      >
      <h1 class="text-2xl font-bold tracking-tight text-foreground">
        HRIS Lite
      </h1>
      <p class="text-sm text-muted-foreground">
        Absensi dan catatan harian pegawai untuk tim kecil
      </p>
    </div>

    <Card class="shadow-sm">
      <CardHeader class="space-y-1">
        <CardTitle class="text-lg">
          Masuk ke Akun
        </CardTitle>
        <CardDescription>
          Gunakan akun Google yang sudah terdaftar sebagai pegawai aktif.
        </CardDescription>
      </CardHeader>

      <CardContent class="space-y-4">
        <div
          v-if="errorMessage"
          class="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
          <span>{{ errorMessage }}</span>
        </div>

        <Button as-child class="w-full h-11 gap-2.5" size="lg">
          <a href="/auth/google">
            <svg class="h-4.5 w-4.5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.27-.96 2.34-2.04 3.06v2.54h3.3c1.93-1.78 3.04-4.4 3.04-7.5 0-.56-.05-1.1-.15-1.63z"
                opacity=".95"
              />
              <path
                fill="currentColor"
                d="M12.17 21c2.76 0 5.08-.91 6.77-2.47l-3.3-2.54c-.91.61-2.08.98-3.47.98-2.67 0-4.93-1.8-5.74-4.22H3.02v2.62A10.2 10.2 0 0 0 12.17 21z"
                opacity=".85"
              />
              <path
                fill="currentColor"
                d="M6.43 12.75a6.12 6.12 0 0 1 0-3.9V6.23H3.02a10.2 10.2 0 0 0 0 9.14l3.41-2.62z"
                opacity=".75"
              />
              <path
                fill="currentColor"
                d="M12.17 4.63c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.24 1.6 14.92.6 12.17.6A10.2 10.2 0 0 0 3.02 6.23l3.41 2.62c.81-2.42 3.07-4.22 5.74-4.22z"
                opacity=".9"
              />
            </svg>
            <span>Masuk dengan Google</span>
          </a>
        </Button>

        <div class="flex items-center gap-2 text-xs text-muted-foreground justify-center pt-1">
          <ShieldCheck class="h-3.5 w-3.5 text-primary" />
          <span>Hanya email pegawai aktif yang dapat masuk</span>
        </div>

        <!-- Strictly dev-only quick login -->
        <div v-if="isDev" class="pt-2">
          <Separator class="mb-3" />
          <button
            type="button"
            class="w-full text-center text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            @click="showDevForm = !showDevForm"
          >
            {{ showDevForm ? 'Sembunyikan' : 'Tampilkan' }} Mode Dev (Preview Lokal)
          </button>

          <div v-if="showDevForm" class="mt-3 space-y-3 rounded-lg border border-dashed border-border bg-muted/40 p-3">
            <div class="space-y-1.5">
              <Label for="dev-email" class="text-xs">Email</Label>
              <Input
                id="dev-email"
                v-model="devEmail"
                type="email"
                placeholder="pemilik@contoh.com"
                class="h-9 bg-background text-sm"
              />
            </div>

            <p v-if="devError" class="text-xs text-destructive">
              {{ devError }}
            </p>

            <div class="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                :disabled="devLoading !== null"
                @click="handleDevLogin('pemilik')"
              >
                {{ devLoading === 'pemilik' ? 'Memuat...' : 'Masuk Pemilik' }}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                :disabled="devLoading !== null"
                @click="handleDevLogin('pegawai')"
              >
                {{ devLoading === 'pegawai' ? 'Memuat...' : 'Masuk Pegawai' }}
              </Button>
            </div>
            <p class="text-[11px] leading-snug text-muted-foreground">
              Hanya aktif di server development lokal dan otomatis dinonaktifkan di build produksi.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>

    <p class="text-center text-xs text-muted-foreground">
      HRIS Lite · Dikembangkan oleh Saiful Anwar
    </p>
  </div>
</template>
