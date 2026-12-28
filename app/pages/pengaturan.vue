<script setup lang="ts">
import {
  AlertCircle,
  CalendarOff,
  CheckCircle2,
  Clock,
  LocateFixed,
  MapPin,
  Plus,
  Save,
  Settings,
  Trash2,
} from 'lucide-vue-next'
import { formatTanggalId, getApiErrorMessage, getCurrentPositionAsync } from '~/utils/format'
import type { ZonaWaktuCode } from '../../shared/utils/timezone'
import { getIanaTimeZone, ZONA_WAKTU_OPTIONS } from '../../shared/utils/timezone'

definePageMeta({
  requiresPemilik: true,
})

const { data, error, refresh } = await useFetch('/api/pengaturan', {
  retry: 0,
})

const form = reactive({
  nama_perusahaan: 'HRIS Lite',
  zona_waktu: 'WIB' as ZonaWaktuCode,
  jam_masuk: '08:00',
  jam_pulang: '17:00',
  toleransi_telat_menit: 15,
  kantor_lat: -6.2,
  kantor_lng: 106.816666,
  kantor_radius_meter: 150,
  tarif_lembur_mode: 'rumus_173' as 'rumus_173' | 'flat',
  tarif_lembur_per_jam: 25000,
})

const nowPreview = ref(new Date())
let previewTimer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  previewTimer = setInterval(() => {
    nowPreview.value = new Date()
  }, 1000)
})

onBeforeUnmount(() => {
  if (previewTimer) clearInterval(previewTimer)
})

const previewTimeServer = computed(() => {
  const hhmmss = new Intl.DateTimeFormat('id-ID', {
    timeZone: getIanaTimeZone(form.zona_waktu),
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(nowPreview.value).replace(/\./g, ':')
  return `${hhmmss} ${form.zona_waktu}`
})

watchEffect(() => {
  if (data.value) {
    Object.assign(form, data.value)
  }
})

const saving = ref(false)
const gpsLoading = ref(false)
const formError = ref('')
const formSuccess = ref('')

async function captureOfficeGps() {
  formError.value = ''
  formSuccess.value = ''
  gpsLoading.value = true
  try {
    const coords = await getCurrentPositionAsync()
    form.kantor_lat = coords.lat
    form.kantor_lng = coords.lng
    formSuccess.value = `Lokasi kantor diperbarui ke koordinat ${coords.lat}, ${coords.lng}. Jangan lupa tekan Simpan.`
  }
  catch (err: any) {
    formError.value = err instanceof Error ? err.message : 'Gagal mengambil lokasi GPS.'
  }
  finally {
    gpsLoading.value = false
  }
}

async function handleSave() {
  formError.value = ''
  formSuccess.value = ''
  saving.value = true
  try {
    await $fetch('/api/pengaturan', {
      method: 'PUT',
      body: { ...form },
    })
    await refresh()
    formSuccess.value = 'Pengaturan berhasil disimpan ke database.'
  }
  catch (err: any) {
    formError.value = getApiErrorMessage(err, 'Gagal menyimpan pengaturan.')
  }
  finally {
    saving.value = false
  }
}

// Hari libur management
const currentYear = Number(
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric' }).format(new Date()),
)
const liburTahun = ref(String(currentYear))
const { data: liburData, refresh: refreshLibur } = await useFetch('/api/libur', {
  query: computed(() => ({ tahun: liburTahun.value })),
  retry: 0,
})

const liburForm = reactive({
  tanggal: '',
  keterangan: '',
})
const liburSaving = ref(false)
const liburDeleting = ref<string | null>(null)
const liburError = ref('')
const liburSuccess = ref('')

async function addLibur() {
  liburError.value = ''
  liburSuccess.value = ''
  liburSaving.value = true
  try {
    await $fetch('/api/libur', {
      method: 'POST',
      body: { tanggal: liburForm.tanggal, keterangan: liburForm.keterangan },
    })
    liburForm.tanggal = ''
    liburForm.keterangan = ''
    liburSuccess.value = 'Hari libur berhasil ditambahkan.'
    await refreshLibur()
  }
  catch (err: any) {
    liburError.value = getApiErrorMessage(err, 'Gagal menambahkan hari libur.')
  }
  finally {
    liburSaving.value = false
  }
}

async function deleteLibur(tanggal: string) {
  liburError.value = ''
  liburSuccess.value = ''
  liburDeleting.value = tanggal
  try {
    await $fetch(`/api/libur/${tanggal}`, { method: 'DELETE' })
    liburSuccess.value = 'Hari libur berhasil dihapus.'
    await refreshLibur()
  }
  catch (err: any) {
    liburError.value = getApiErrorMessage(err, 'Gagal menghapus hari libur.')
  }
  finally {
    liburDeleting.value = null
  }
}
</script>

<template>
  <div class="space-y-5">
    <div>
      <h2 class="text-xl font-bold tracking-tight text-foreground">
        Pengaturan
      </h2>
      <p class="text-sm text-muted-foreground">
        Atur jam kerja, toleransi keterlambatan, titik lokasi &amp; radius kantor, serta tarif lembur.
      </p>
    </div>

    <Card v-if="error" class="border-amber-300 bg-amber-50/70">
      <CardContent class="flex items-start gap-3 p-4 text-xs text-amber-900">
        <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
        <span>{{ getApiErrorMessage(error, 'Database belum siap. Hubungkan DATABASE_URL terlebih dahulu.') }}</span>
      </CardContent>
    </Card>

    <form v-else class="space-y-5" @submit.prevent="handleSave">
      <Card>
        <CardHeader>
          <CardTitle class="text-base flex items-center gap-2">
            <Clock class="h-4 w-4 text-primary" />
            <span>Identitas &amp; Jam Kerja</span>
          </CardTitle>
        </CardHeader>
        <CardContent class="grid gap-4 sm:grid-cols-2">
          <div class="space-y-1.5 sm:col-span-2">
            <Label for="nama_perusahaan">Nama Usaha / Tim</Label>
            <Input id="nama_perusahaan" v-model="form.nama_perusahaan" required />
          </div>
          <div class="space-y-1.5 sm:col-span-2">
            <Label for="zona_waktu">Zona Waktu Server</Label>
            <select
              id="zona_waktu"
              v-model="form.zona_waktu"
              class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option
                v-for="opt in ZONA_WAKTU_OPTIONS"
                :key="opt.code"
                :value="opt.code"
              >
                {{ opt.label }}
              </option>
            </select>
            <p class="text-xs text-muted-foreground">
              Pratinjau jam server saat ini:
              <strong class="tabular-nums text-foreground">{{ previewTimeServer }}</strong>
            </p>
          </div>
          <div class="space-y-1.5">
            <Label for="jam_masuk">Jam Masuk</Label>
            <Input id="jam_masuk" v-model="form.jam_masuk" type="time" required />
          </div>
          <div class="space-y-1.5">
            <Label for="jam_pulang">Jam Pulang</Label>
            <Input id="jam_pulang" v-model="form.jam_pulang" type="time" required />
          </div>
          <div class="space-y-1.5 sm:col-span-2">
            <Label for="toleransi">Toleransi Keterlambatan (menit)</Label>
            <Input
              id="toleransi"
              v-model.number="form.toleransi_telat_menit"
              type="number"
              min="0"
              max="180"
              required
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <CardTitle class="text-base flex items-center gap-2">
              <MapPin class="h-4 w-4 text-primary" />
              <span>Lokasi &amp; Radius Kantor (GPS)</span>
            </CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              class="gap-1.5"
              :disabled="gpsLoading"
              @click="captureOfficeGps"
            >
              <LocateFixed class="h-4 w-4" />
              <span>{{ gpsLoading ? 'Mengambil...' : 'Ambil Lokasi GPS Saat Ini' }}</span>
            </Button>
          </div>
          <CardDescription>
            Pegawai yang absen di luar radius tetap tercatat dengan penanda khusus <code class="text-xs">Luar Radius</code>.
          </CardDescription>
        </CardHeader>
        <CardContent class="grid gap-4 sm:grid-cols-3">
          <div class="space-y-1.5">
            <Label for="kantor_lat">Latitude</Label>
            <Input
              id="kantor_lat"
              v-model.number="form.kantor_lat"
              type="number"
              step="any"
              required
            />
          </div>
          <div class="space-y-1.5">
            <Label for="kantor_lng">Longitude</Label>
            <Input
              id="kantor_lng"
              v-model.number="form.kantor_lng"
              type="number"
              step="any"
              required
            />
          </div>
          <div class="space-y-1.5">
            <Label for="kantor_radius">Radius (meter)</Label>
            <Input
              id="kantor_radius"
              v-model.number="form.kantor_radius_meter"
              type="number"
              min="10"
              max="50000"
              required
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle class="text-base flex items-center gap-2">
            <Settings class="h-4 w-4 text-primary" />
            <span>Tarif Lembur</span>
          </CardTitle>
        </CardHeader>
        <CardContent class="grid gap-4 sm:grid-cols-2">
          <div class="space-y-1.5">
            <Label for="tarif_mode">Mode Perhitungan</Label>
            <select
              id="tarif_mode"
              v-model="form.tarif_lembur_mode"
              class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="rumus_173">
                Rumus 1/173 Upah (1,5x &amp; 2x)
              </option>
              <option value="flat">
                Tarif Flat per Jam
              </option>
            </select>
          </div>
          <div class="space-y-1.5">
            <Label for="tarif_flat">Tarif Flat per Jam (Rp)</Label>
            <Input
              id="tarif_flat"
              v-model.number="form.tarif_lembur_per_jam"
              type="number"
              min="0"
              step="1000"
              required
            />
          </div>
        </CardContent>
      </Card>

      <div
        v-if="formError"
        class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
      >
        <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
        <span>{{ formError }}</span>
      </div>

      <div
        v-if="formSuccess"
        class="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
      >
        <CheckCircle2 class="h-4 w-4 shrink-0 mt-0.5" />
        <span>{{ formSuccess }}</span>
      </div>

      <div class="flex justify-end">
        <Button type="submit" class="gap-2" :disabled="saving">
          <Save class="h-4 w-4" />
          <span>{{ saving ? 'Menyimpan...' : 'Simpan Pengaturan' }}</span>
        </Button>
      </div>
    </form>

    <!-- Hari Libur Section -->
    <Card v-if="!error">
      <CardHeader class="pb-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <CardTitle class="text-base flex items-center gap-2">
            <CalendarOff class="h-4 w-4 text-primary" />
            <span>Hari Libur Nasional / Perusahaan</span>
          </CardTitle>
          <Input
            v-model="liburTahun"
            type="number"
            min="2020"
            max="2040"
            class="h-8 w-24 text-center"
            aria-label="Tahun hari libur"
          />
        </div>
        <CardDescription>
          Tanggal yang terdaftar tidak akan dihitung sebagai alpha pada rekap kehadiran bulanan.
        </CardDescription>
      </CardHeader>

      <CardContent class="space-y-4">
        <form class="grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end" @submit.prevent="addLibur">
          <div class="space-y-1.5">
            <Label for="libur-tgl" class="text-xs">Tanggal</Label>
            <Input id="libur-tgl" v-model="liburForm.tanggal" type="date" required />
          </div>
          <div class="space-y-1.5">
            <Label for="libur-ket" class="text-xs">Keterangan</Label>
            <Input id="libur-ket" v-model="liburForm.keterangan" placeholder="Contoh: Libur Lebaran" required />
          </div>
          <Button type="submit" class="gap-1.5" :disabled="liburSaving">
            <Plus class="h-4 w-4" />
            <span>{{ liburSaving ? 'Menyimpan...' : 'Tambah' }}</span>
          </Button>
        </form>

        <div
          v-if="liburError"
          class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
          <span>{{ liburError }}</span>
        </div>

        <div
          v-if="liburSuccess"
          class="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
        >
          <CheckCircle2 class="h-4 w-4 shrink-0 mt-0.5" />
          <span>{{ liburSuccess }}</span>
        </div>

        <p v-if="!liburData?.items?.length" class="py-4 text-center text-xs text-muted-foreground">
          Belum ada hari libur tercatat untuk tahun {{ liburTahun }}.
        </p>

        <div v-else class="divide-y divide-border rounded-lg border border-border">
          <div
            v-for="h in liburData.items"
            :key="h.tanggal"
            class="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
          >
            <div>
              <p class="font-medium text-foreground">
                {{ formatTanggalId(h.tanggal, true) }}
              </p>
              <p class="text-xs text-muted-foreground">
                {{ h.keterangan }}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              class="h-8 w-8 text-muted-foreground hover:text-destructive"
              aria-label="Hapus hari libur"
              :disabled="liburDeleting === h.tanggal"
              @click="deleteLibur(h.tanggal)"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
