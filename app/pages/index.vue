<script setup lang="ts">
import { useOnline } from '@vueuse/core'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Database,
  FileText,
  LogIn,
  LogOut,
  MapPin,
  NotebookPen,
  Users,
} from 'lucide-vue-next'
import {
  formatJam,
  formatTanggalId,
  getApiErrorMessage,
  getCurrentPositionAsync,
  statusBadgeClass,
  statusLabel,
} from '~/utils/format'
import { getIanaTimeZone, normalizeZonaWaktu } from '../../shared/utils/timezone'

const { user } = useUserSession()
const isOnline = useOnline()

const now = ref(new Date())
let timer: ReturnType<typeof setInterval> | null = null

const { data: health } = await useFetch('/api/health')

const {
  data: attendance,
  error: attendanceError,
  refresh: refreshAttendance,
} = await useFetch('/api/kehadiran/hari-ini', {
  retry: 0,
})

const keterangan = ref('')
const actionLoading = ref<'masuk' | 'pulang' | null>(null)
const actionError = ref('')
const actionSuccess = ref('')

onMounted(() => {
  timer = setInterval(() => {
    now.value = new Date()
  }, 1000)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

const activeZona = computed(() =>
  normalizeZonaWaktu(attendance.value?.settings?.zona_waktu || health.value?.zonaWaktu),
)
const activeIana = computed(() => getIanaTimeZone(activeZona.value))

const currentTimeServer = computed(() =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: activeIana.value,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now.value).replace(/\./g, ':'),
)

const currentDateServer = computed(() =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: activeIana.value,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now.value),
)

const isPemilik = computed(() => user.value?.role === 'pemilik')
const dbNotConfigured = computed(() =>
  health.value?.db === 'not_configured' || attendanceError.value?.statusCode === 503,
)

const today = computed(() => attendance.value?.today ?? null)
const recent = computed(() => attendance.value?.recent ?? [])
const isOnLeave = computed(() => Boolean(today.value && ['izin', 'sakit', 'cuti'].includes(today.value.status)))
const canClockIn = computed(() =>
  Boolean(isOnline.value && !dbNotConfigured.value && !today.value?.jamMasuk && !isOnLeave.value),
)
const canClockOut = computed(() =>
  Boolean(isOnline.value && !dbNotConfigured.value && today.value?.jamMasuk && !today.value?.jamPulang),
)

const dbBadge = computed(() => {
  switch (health.value?.db) {
    case 'connected':
      return { label: 'Database Terhubung', variant: 'secondary' as const }
    case 'not_configured':
      return { label: 'DATABASE_URL Belum Diisi', variant: 'outline' as const }
    default:
      return { label: 'Koneksi DB Gagal', variant: 'destructive' as const }
  }
})

async function handleClock(type: 'masuk' | 'pulang') {
  actionError.value = ''
  actionSuccess.value = ''
  actionLoading.value = type

  try {
    const coords = await getCurrentPositionAsync()
    const payload = {
      lat: coords.lat,
      lng: coords.lng,
      ...(keterangan.value.trim() ? { keterangan: keterangan.value.trim() } : {}),
    }

    if (type === 'masuk') {
      const res = await $fetch<{ diLuarRadius: boolean, jarakMeter: number, radiusKantor: number }>('/api/kehadiran/masuk', {
        method: 'POST',
        body: payload,
      })
      actionSuccess.value = res.diLuarRadius
        ? `Absen masuk tercatat (${res.jarakMeter} m dari kantor — ditandai di luar radius ${res.radiusKantor} m).`
        : `Absen masuk berhasil tercatat dalam radius kantor (${res.jarakMeter} m).`
    }
    else {
      await $fetch('/api/kehadiran/pulang', {
        method: 'POST',
        body: payload,
      })
      actionSuccess.value = 'Absen pulang berhasil tercatat.'
    }

    keterangan.value = ''
    await refreshAttendance()
  }
  catch (err: any) {
    actionError.value = err instanceof Error && !('data' in err)
      ? err.message
      : getApiErrorMessage(err, `Gagal melakukan absen ${type}.`)
  }
  finally {
    actionLoading.value = null
  }
}
</script>

<template>
  <div class="space-y-5">
    <!-- Greeting Header -->
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p class="text-sm text-muted-foreground">
          Selamat datang kembali,
        </p>
        <h2 class="text-2xl font-bold tracking-tight text-foreground">
          {{ user?.nama }}
        </h2>
        <div class="mt-1.5 flex flex-wrap items-center gap-2">
          <Badge variant="secondary" class="capitalize">
            {{ user?.jabatan || user?.role }}
          </Badge>
          <Badge :variant="dbBadge.variant">
            {{ dbBadge.label }}
          </Badge>
        </div>
      </div>

      <div class="hidden sm:flex items-center gap-2 text-sm text-muted-foreground">
        <CalendarDays class="h-4 w-4" />
        <span>{{ currentDateServer }}</span>
      </div>
    </div>

    <!-- Setup Banner if DATABASE_URL not yet set -->
    <Card v-if="dbNotConfigured" class="border-amber-300 bg-amber-50/70">
      <CardContent class="flex items-start gap-3 p-4 text-sm text-amber-900">
        <Database class="h-5 w-5 shrink-0 mt-0.5 text-amber-700" />
        <div class="space-y-1">
          <p class="font-semibold">
            Database Neon Postgres belum dihubungkan
          </p>
          <p class="text-xs leading-relaxed text-amber-800">
            Isi <code class="rounded bg-amber-100 px-1 py-0.5">DATABASE_URL</code> di file <code class="rounded bg-amber-100 px-1 py-0.5">.env</code> dengan pooled connection string dari Neon Postgres, lalu jalankan <code class="rounded bg-amber-100 px-1 py-0.5">npm run db:push</code> dan <code class="rounded bg-amber-100 px-1 py-0.5">npm run db:seed</code>.
          </p>
        </div>
      </CardContent>
    </Card>

    <!-- Main Clock-In / Clock-Out Card -->
    <Card class="overflow-hidden border-primary/20 shadow-sm">
      <div class="bg-gradient-to-br from-primary to-teal-800 px-5 py-6 text-primary-foreground">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-xs font-medium uppercase tracking-wider text-primary-foreground/80">
              Waktu Saat Ini ({{ activeZona }})
            </p>
            <p class="mt-1 text-4xl font-bold tabular-nums tracking-tight">
              {{ currentTimeServer }}
            </p>
            <p class="mt-1 text-xs text-primary-foreground/85 sm:hidden">
              {{ currentDateServer }}
            </p>
          </div>
          <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
            <Clock class="h-6 w-6" />
          </div>
        </div>
        <div v-if="attendance?.settings" class="mt-4 flex flex-wrap items-center gap-2 text-xs text-primary-foreground/90">
          <span class="rounded-full bg-white/15 px-2.5 py-0.5">
            Jam kerja {{ attendance.settings.jam_masuk }}–{{ attendance.settings.jam_pulang }}
          </span>
          <span class="rounded-full bg-white/15 px-2.5 py-0.5">
            Zona {{ activeZona }}
          </span>
          <span class="rounded-full bg-white/15 px-2.5 py-0.5">
            Radius kantor {{ attendance.settings.kantor_radius_meter }} m
          </span>
        </div>
      </div>

      <CardContent class="p-5 space-y-4">
        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-lg border border-border bg-muted/40 p-3">
            <p class="text-xs text-muted-foreground">
              Jam Masuk
            </p>
            <p class="mt-1 text-lg font-semibold tabular-nums text-foreground">
              {{ formatJam(today?.jamMasuk) }}
            </p>
          </div>
          <div class="rounded-lg border border-border bg-muted/40 p-3">
            <p class="text-xs text-muted-foreground">
              Jam Pulang
            </p>
            <p class="mt-1 text-lg font-semibold tabular-nums text-foreground">
              {{ formatJam(today?.jamPulang) }}
            </p>
          </div>
        </div>

        <div v-if="today" class="flex flex-wrap items-center gap-2">
          <Badge variant="outline" :class="statusBadgeClass(today.status)">
            {{ statusLabel(today.status) }}
          </Badge>
          <Badge
            v-if="today.jarakMeter !== null && today.jarakMeter !== undefined"
            variant="outline"
            :class="today.diLuarRadius
              ? 'bg-amber-50 text-amber-800 border-amber-300 gap-1'
              : 'bg-emerald-50 text-emerald-700 border-emerald-200 gap-1'"
          >
            <AlertTriangle v-if="today.diLuarRadius" class="h-3 w-3" />
            <MapPin v-else class="h-3 w-3" />
            <span>
              {{ today.diLuarRadius ? `Luar Radius (${today.jarakMeter} m)` : `Dalam Radius (${today.jarakMeter} m)` }}
            </span>
          </Badge>
        </div>

        <div v-if="canClockIn || canClockOut" class="space-y-1.5">
          <Label for="ket-absen" class="text-xs text-muted-foreground">
            Keterangan (opsional)
          </Label>
          <Input
            id="ket-absen"
            v-model="keterangan"
            placeholder="Contoh: tugas luar / kunjungan klien"
            class="h-10"
          />
        </div>

        <div
          v-if="actionError"
          class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
          <span>{{ actionError }}</span>
        </div>

        <div
          v-if="actionSuccess"
          class="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
        >
          <CheckCircle2 class="h-4 w-4 shrink-0 mt-0.5" />
          <span>{{ actionSuccess }}</span>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <Button
            class="h-11 gap-2"
            :disabled="!canClockIn || actionLoading !== null"
            @click="handleClock('masuk')"
          >
            <LogIn class="h-4 w-4" />
            <span>{{ actionLoading === 'masuk' ? 'Mengambil GPS...' : 'Absen Masuk' }}</span>
          </Button>
          <Button
            variant="outline"
            class="h-11 gap-2"
            :disabled="!canClockOut || actionLoading !== null"
            @click="handleClock('pulang')"
          >
            <LogOut class="h-4 w-4" />
            <span>{{ actionLoading === 'pulang' ? 'Mengambil GPS...' : 'Absen Pulang' }}</span>
          </Button>
        </div>

        <div class="flex items-center gap-2 text-xs text-muted-foreground">
          <MapPin class="h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            Jam memakai server {{ activeZona }} dan lokasi GPS dicatat otomatis. Absen di luar radius kantor tetap diizinkan dengan penanda khusus.
          </span>
        </div>
      </CardContent>
    </Card>

    <!-- Recent Attendance -->
    <Card v-if="recent.length > 0">
      <CardHeader class="pb-3">
        <CardTitle class="text-base">
          Riwayat Kehadiran Terbaru
        </CardTitle>
        <CardDescription>
          10 catatan kehadiran terakhir Anda
        </CardDescription>
      </CardHeader>
      <CardContent class="divide-y divide-border p-0">
        <div
          v-for="row in recent"
          :key="row.id"
          class="flex items-center justify-between gap-3 px-5 py-3"
        >
          <div class="min-w-0">
            <p class="text-sm font-medium text-foreground">
              {{ formatTanggalId(row.tanggal, true) }}
            </p>
            <p class="mt-0.5 text-xs tabular-nums text-muted-foreground">
              Masuk {{ formatJam(row.jamMasuk) }} · Pulang {{ formatJam(row.jamPulang) }}
              <span v-if="row.keterangan"> · {{ row.keterangan }}</span>
            </p>
          </div>
          <div class="flex shrink-0 flex-col items-end gap-1">
            <Badge variant="outline" :class="statusBadgeClass(row.status)">
              {{ statusLabel(row.status) }}
            </Badge>
            <span
              v-if="row.diLuarRadius"
              class="text-[10px] font-medium text-amber-700"
            >
              Luar Radius
            </span>
          </div>
        </div>
      </CardContent>
    </Card>

    <!-- Quick Actions -->
    <div class="space-y-3">
      <h3 class="text-sm font-semibold text-foreground">
        Aksi Cepat
      </h3>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <NuxtLink to="/pengajuan" class="group">
          <Card class="h-full transition-colors group-hover:border-primary/40">
            <CardContent class="flex items-center gap-3.5 p-4">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <FileText class="h-5 w-5" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold text-foreground">
                  Pengajuan
                </p>
                <p class="truncate text-xs text-muted-foreground">
                  Izin, sakit, cuti, koreksi &amp; lembur
                </p>
              </div>
              <ArrowRight class="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </CardContent>
          </Card>
        </NuxtLink>

        <NuxtLink to="/catatan" class="group">
          <Card class="h-full transition-colors group-hover:border-primary/40">
            <CardContent class="flex items-center gap-3.5 p-4">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <NotebookPen class="h-5 w-5" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold text-foreground">
                  Catatan Harian
                </p>
                <p class="truncate text-xs text-muted-foreground">
                  Catat pekerjaan &amp; kendala hari ini
                </p>
              </div>
              <ArrowRight class="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </CardContent>
          </Card>
        </NuxtLink>

        <NuxtLink v-if="isPemilik" to="/persetujuan" class="group">
          <Card class="h-full transition-colors group-hover:border-primary/40">
            <CardContent class="flex items-center gap-3.5 p-4">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <CheckCircle2 class="h-5 w-5" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold text-foreground">
                  Persetujuan
                </p>
                <p class="truncate text-xs text-muted-foreground">
                  Tinjau izin, lembur &amp; koreksi absen
                </p>
              </div>
              <ArrowRight class="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </CardContent>
          </Card>
        </NuxtLink>

        <NuxtLink v-if="isPemilik" to="/pegawai" class="group">
          <Card class="h-full transition-colors group-hover:border-primary/40">
            <CardContent class="flex items-center gap-3.5 p-4">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <Users class="h-5 w-5" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold text-foreground">
                  Data Pegawai
                </p>
                <p class="truncate text-xs text-muted-foreground">
                  Kelola biodata, email &amp; jatah cuti
                </p>
              </div>
              <ArrowRight class="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </CardContent>
          </Card>
        </NuxtLink>
      </div>
    </div>
  </div>
</template>
