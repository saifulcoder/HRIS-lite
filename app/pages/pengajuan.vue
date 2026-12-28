<script setup lang="ts">
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Send,
  Trash2,
} from 'lucide-vue-next'
import {
  formatJam,
  formatRupiah,
  formatTanggalId,
  getApiErrorMessage,
  statusBadgeClass,
  statusLabel,
} from '~/utils/format'

const todayStr = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date())

const {
  data: izinData,
  error: izinError,
  refresh: refreshIzin,
} = await useFetch('/api/izin', {
  query: { scope: 'mine' },
  retry: 0,
})

const {
  data: koreksiData,
  refresh: refreshKoreksi,
} = await useFetch('/api/koreksi', {
  query: { scope: 'mine' },
  retry: 0,
})

const {
  data: lemburData,
  refresh: refreshLembur,
} = await useFetch('/api/lembur', {
  query: { scope: 'mine' },
  retry: 0,
})

const { data: attendanceData } = await useFetch('/api/kehadiran/hari-ini', {
  retry: 0,
})

// Izin form
const izinForm = reactive({
  jenis: 'izin' as 'izin' | 'sakit' | 'cuti',
  dari: todayStr,
  sampai: todayStr,
  alasan: '',
  lampiranUrl: '',
})
const izinSaving = ref(false)
const izinFormError = ref('')
const izinFormSuccess = ref('')

const estimatedDays = computed(() => {
  if (!izinForm.dari || !izinForm.sampai) return 0
  const [sy, sm, sd] = izinForm.dari.split('-').map(Number)
  const [ey, em, ed] = izinForm.sampai.split('-').map(Number)
  if (!sy || !sm || !sd || !ey || !em || !ed) return 0
  const diff = Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)
  if (diff < 0) return 0
  return Math.floor(diff / 86_400_000) + 1
})

async function submitIzin() {
  izinFormError.value = ''
  izinFormSuccess.value = ''
  izinSaving.value = true
  try {
    await $fetch('/api/izin', {
      method: 'POST',
      body: {
        jenis: izinForm.jenis,
        dari: izinForm.dari,
        sampai: izinForm.sampai,
        alasan: izinForm.alasan,
        ...(izinForm.jenis === 'sakit' && izinForm.lampiranUrl.trim()
          ? { lampiranUrl: izinForm.lampiranUrl.trim() }
          : {}),
      },
    })
    izinForm.alasan = ''
    izinForm.lampiranUrl = ''
    izinFormSuccess.value = 'Pengajuan berhasil dikirim dan menunggu persetujuan Pemilik.'
    await refreshIzin()
  }
  catch (err: any) {
    izinFormError.value = getApiErrorMessage(err, 'Gagal mengirim pengajuan.')
  }
  finally {
    izinSaving.value = false
  }
}

// Koreksi form
const koreksiForm = reactive({
  tanggal: todayStr,
  masukBaru: '',
  pulangBaru: '',
  alasan: '',
})
const koreksiSaving = ref(false)
const koreksiFormError = ref('')
const koreksiFormSuccess = ref('')

const existingAttendanceOnDate = computed(() => {
  const list = attendanceData.value?.recent ?? []
  return list.find(row => row.tanggal === koreksiForm.tanggal) ?? null
})

async function submitKoreksi() {
  koreksiFormError.value = ''
  koreksiFormSuccess.value = ''
  koreksiSaving.value = true
  try {
    await $fetch('/api/koreksi', {
      method: 'POST',
      body: {
        tanggal: koreksiForm.tanggal,
        masukBaru: koreksiForm.masukBaru || null,
        pulangBaru: koreksiForm.pulangBaru || null,
        alasan: koreksiForm.alasan,
      },
    })
    koreksiForm.masukBaru = ''
    koreksiForm.pulangBaru = ''
    koreksiForm.alasan = ''
    koreksiFormSuccess.value = 'Usulan koreksi absen berhasil dikirim dan menunggu persetujuan Pemilik.'
    await refreshKoreksi()
  }
  catch (err: any) {
    koreksiFormError.value = getApiErrorMessage(err, 'Gagal mengirim koreksi absen.')
  }
  finally {
    koreksiSaving.value = false
  }
}

// Lembur form
const lemburForm = reactive({
  tanggal: todayStr,
  mulai: '17:00',
  selesai: '19:00',
  pekerjaan: '',
})
const lemburSaving = ref(false)
const lemburCancellingId = ref<string | null>(null)
const lemburFormError = ref('')
const lemburFormSuccess = ref('')

const estimatedOvertimeHours = computed(() => {
  if (!lemburForm.mulai || !lemburForm.selesai) return 0
  const [mh = 0, mm = 0] = lemburForm.mulai.split(':').map(Number)
  const [sh = 0, sm = 0] = lemburForm.selesai.split(':').map(Number)
  const diff = (sh * 60 + sm) - (mh * 60 + mm)
  if (diff <= 0) return 0
  return Math.round((diff / 60) * 100) / 100
})

async function submitLembur() {
  lemburFormError.value = ''
  lemburFormSuccess.value = ''
  lemburSaving.value = true
  try {
    await $fetch('/api/lembur', {
      method: 'POST',
      body: {
        tanggal: lemburForm.tanggal,
        mulai: lemburForm.mulai,
        selesai: lemburForm.selesai,
        pekerjaan: lemburForm.pekerjaan,
      },
    })
    lemburForm.pekerjaan = ''
    lemburFormSuccess.value = 'Pengajuan lembur berhasil dikirim dan menunggu persetujuan Pemilik.'
    await refreshLembur()
  }
  catch (err: any) {
    lemburFormError.value = getApiErrorMessage(err, 'Gagal mengirim pengajuan lembur.')
  }
  finally {
    lemburSaving.value = false
  }
}

async function cancelLembur(id: string) {
  lemburFormError.value = ''
  lemburFormSuccess.value = ''
  lemburCancellingId.value = id
  try {
    await $fetch(`/api/lembur/${id}`, { method: 'DELETE' })
    lemburFormSuccess.value = 'Pengajuan lembur dibatalkan.'
    await refreshLembur()
  }
  catch (err: any) {
    lemburFormError.value = getApiErrorMessage(err, 'Gagal membatalkan pengajuan lembur.')
  }
  finally {
    lemburCancellingId.value = null
  }
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <h2 class="text-xl font-bold tracking-tight text-foreground">
        Pengajuan
      </h2>
      <p class="text-sm text-muted-foreground">
        Ajukan izin, sakit, cuti, koreksi absen, atau lembur untuk disetujui Pemilik.
      </p>
    </div>

    <Card v-if="izinError" class="border-amber-300 bg-amber-50/70">
      <CardContent class="flex items-start gap-3 p-4 text-xs text-amber-900">
        <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
        <span>{{ getApiErrorMessage(izinError, 'Database belum siap. Hubungkan DATABASE_URL terlebih dahulu.') }}</span>
      </CardContent>
    </Card>

    <Tabs v-else default-value="izin" class="w-full">
      <TabsList class="grid w-full grid-cols-3">
        <TabsTrigger value="izin">
          Izin / Cuti
        </TabsTrigger>
        <TabsTrigger value="koreksi">
          Koreksi
        </TabsTrigger>
        <TabsTrigger value="lembur">
          Lembur
        </TabsTrigger>
      </TabsList>

      <!-- Tab Izin, Sakit, Cuti -->
      <TabsContent value="izin" class="mt-4 space-y-4">
        <div v-if="izinData?.ringkasanCuti" class="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          <Card>
            <CardContent class="p-3">
              <p class="text-[11px] text-muted-foreground">
                Jatah ({{ izinData.ringkasanCuti.tahun }})
              </p>
              <p class="mt-0.5 text-lg font-bold tabular-nums">
                {{ izinData.ringkasanCuti.jatahCuti }} hr
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent class="p-3">
              <p class="text-[11px] text-muted-foreground">
                Terpakai
              </p>
              <p class="mt-0.5 text-lg font-bold tabular-nums">
                {{ izinData.ringkasanCuti.cutiTerpakai }} hr
              </p>
            </CardContent>
          </Card>
          <Card class="hidden sm:block">
            <CardContent class="p-3">
              <p class="text-[11px] text-muted-foreground">
                Menunggu
              </p>
              <p class="mt-0.5 text-lg font-bold tabular-nums text-amber-700">
                {{ izinData.ringkasanCuti.cutiMenunggu }} hr
              </p>
            </CardContent>
          </Card>
          <Card class="border-primary/30 bg-accent/50">
            <CardContent class="p-3">
              <p class="text-[11px] text-accent-foreground">
                Sisa Cuti
              </p>
              <p class="mt-0.5 text-lg font-bold tabular-nums text-primary">
                {{ izinData.ringkasanCuti.sisaCuti }} hr
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader class="pb-3">
            <CardTitle class="text-base flex items-center gap-2">
              <FileText class="h-4 w-4 text-primary" />
              <span>Form Izin, Sakit &amp; Cuti</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form class="space-y-4" @submit.prevent="submitIzin">
              <div class="grid grid-cols-3 gap-2">
                <Button
                  v-for="j in (['izin', 'sakit', 'cuti'] as const)"
                  :key="j"
                  type="button"
                  size="sm"
                  :variant="izinForm.jenis === j ? 'default' : 'outline'"
                  class="capitalize"
                  @click="izinForm.jenis = j"
                >
                  {{ j }}
                </Button>
              </div>

              <div class="grid gap-3 sm:grid-cols-2">
                <div class="space-y-1.5">
                  <Label for="izin-dari">Dari Tanggal</Label>
                  <Input id="izin-dari" v-model="izinForm.dari" type="date" required />
                </div>
                <div class="space-y-1.5">
                  <Label for="izin-sampai">Sampai Tanggal</Label>
                  <Input id="izin-sampai" v-model="izinForm.sampai" type="date" required />
                </div>
              </div>

              <p class="text-xs text-muted-foreground">
                Durasi pengajuan: <strong class="text-foreground">{{ estimatedDays }} hari</strong>
              </p>

              <div class="space-y-1.5">
                <Label for="izin-alasan">Alasan</Label>
                <Textarea
                  id="izin-alasan"
                  v-model="izinForm.alasan"
                  rows="3"
                  placeholder="Tuliskan alasan izin/sakit/cuti dengan jelas..."
                  required
                />
              </div>

              <div v-if="izinForm.jenis === 'sakit'" class="space-y-1.5">
                <Label for="izin-lampiran">Link Surat Dokter (opsional)</Label>
                <Input
                  id="izin-lampiran"
                  v-model="izinForm.lampiranUrl"
                  type="url"
                  placeholder="https://..."
                />
              </div>

              <div
                v-if="izinFormError"
                class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
                <span>{{ izinFormError }}</span>
              </div>

              <div
                v-if="izinFormSuccess"
                class="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
              >
                <CheckCircle2 class="h-4 w-4 shrink-0 mt-0.5" />
                <span>{{ izinFormSuccess }}</span>
              </div>

              <Button type="submit" class="w-full sm:w-auto gap-2" :disabled="izinSaving">
                <Send class="h-4 w-4" />
                <span>{{ izinSaving ? 'Mengirim...' : 'Kirim Pengajuan' }}</span>
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="pb-3">
            <CardTitle class="text-base">
              Riwayat Izin &amp; Cuti Saya
            </CardTitle>
          </CardHeader>
          <CardContent class="p-0">
            <p
              v-if="!izinData?.items?.length"
              class="px-5 py-6 text-center text-xs text-muted-foreground"
            >
              Belum ada riwayat pengajuan izin, sakit, atau cuti.
            </p>
            <div v-else class="divide-y divide-border">
              <div
                v-for="item in izinData.items"
                :key="item.id"
                class="flex items-start justify-between gap-3 px-5 py-3.5"
              >
                <div class="min-w-0 space-y-0.5">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-sm font-semibold capitalize">{{ item.jenis }}</span>
                    <span class="text-xs text-muted-foreground">
                      · {{ item.jumlahHari }} hari
                    </span>
                  </div>
                  <p class="text-xs text-muted-foreground">
                    {{ formatTanggalId(item.dari) }}
                    <span v-if="item.dari !== item.sampai"> – {{ formatTanggalId(item.sampai) }}</span>
                  </p>
                  <p class="text-xs text-foreground/90">
                    {{ item.alasan }}
                  </p>
                </div>
                <Badge variant="outline" :class="statusBadgeClass(item.status)" class="shrink-0">
                  {{ statusLabel(item.status) }}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <!-- Tab Koreksi Absen -->
      <TabsContent value="koreksi" class="mt-4 space-y-4">
        <Card>
          <CardHeader class="pb-3">
            <CardTitle class="text-base flex items-center gap-2">
              <CalendarClock class="h-4 w-4 text-primary" />
              <span>Usulan Koreksi Absen</span>
            </CardTitle>
            <CardDescription>
              Gunakan jika lupa absen masuk atau pulang. Jam lama akan tetap disimpan sebagai riwayat.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form class="space-y-4" @submit.prevent="submitKoreksi">
              <div class="space-y-1.5">
                <Label for="kor-tgl">Tanggal</Label>
                <Input
                  id="kor-tgl"
                  v-model="koreksiForm.tanggal"
                  type="date"
                  :max="todayStr"
                  required
                />
                <p v-if="existingAttendanceOnDate" class="text-xs text-muted-foreground">
                  Tercatat saat ini: Masuk <strong>{{ formatJam(existingAttendanceOnDate.jamMasuk) }}</strong> · Pulang <strong>{{ formatJam(existingAttendanceOnDate.jamPulang) }}</strong>
                </p>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-1.5">
                  <Label for="kor-masuk">Jam Masuk Baru</Label>
                  <Input id="kor-masuk" v-model="koreksiForm.masukBaru" type="time" />
                </div>
                <div class="space-y-1.5">
                  <Label for="kor-pulang">Jam Pulang Baru</Label>
                  <Input id="kor-pulang" v-model="koreksiForm.pulangBaru" type="time" />
                </div>
              </div>

              <div class="space-y-1.5">
                <Label for="kor-alasan">Alasan</Label>
                <Textarea
                  id="kor-alasan"
                  v-model="koreksiForm.alasan"
                  rows="3"
                  placeholder="Contoh: lupa menekan tombol pulang saat buru-buru..."
                  required
                />
              </div>

              <div
                v-if="koreksiFormError"
                class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
                <span>{{ koreksiFormError }}</span>
              </div>

              <div
                v-if="koreksiFormSuccess"
                class="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
              >
                <CheckCircle2 class="h-4 w-4 shrink-0 mt-0.5" />
                <span>{{ koreksiFormSuccess }}</span>
              </div>

              <Button type="submit" class="w-full sm:w-auto gap-2" :disabled="koreksiSaving">
                <Send class="h-4 w-4" />
                <span>{{ koreksiSaving ? 'Mengirim...' : 'Kirim Koreksi' }}</span>
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="pb-3">
            <CardTitle class="text-base">
              Riwayat Koreksi Saya
            </CardTitle>
          </CardHeader>
          <CardContent class="p-0">
            <p
              v-if="!koreksiData?.items?.length"
              class="px-5 py-6 text-center text-xs text-muted-foreground"
            >
              Belum ada riwayat koreksi absen.
            </p>
            <div v-else class="divide-y divide-border">
              <div
                v-for="item in koreksiData.items"
                :key="item.id"
                class="flex items-start justify-between gap-3 px-5 py-3.5"
              >
                <div class="min-w-0 space-y-1">
                  <p class="text-sm font-semibold">
                    {{ formatTanggalId(item.tanggal, true) }}
                  </p>
                  <div class="flex flex-wrap items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
                    <span>{{ formatJam(item.masukLama) }}/{{ formatJam(item.pulangLama) }}</span>
                    <ArrowRight class="h-3 w-3" />
                    <span class="font-medium text-foreground">
                      {{ formatJam(item.masukBaru ?? item.masukLama) }}/{{ formatJam(item.pulangBaru ?? item.pulangLama) }}
                    </span>
                  </div>
                  <p class="text-xs text-foreground/90">
                    {{ item.alasan }}
                  </p>
                </div>
                <Badge variant="outline" :class="statusBadgeClass(item.status)" class="shrink-0">
                  {{ statusLabel(item.status) }}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <!-- Tab Lembur -->
      <TabsContent value="lembur" class="mt-4 space-y-4">
        <Card>
          <CardHeader class="pb-3">
            <CardTitle class="text-base flex items-center gap-2">
              <Clock class="h-4 w-4 text-primary" />
              <span>Pengajuan Lembur</span>
            </CardTitle>
            <CardDescription>
              Catat tanggal, jam mulai–selesai, serta uraian pekerjaan lembur untuk disetujui Pemilik.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form class="space-y-4" @submit.prevent="submitLembur">
              <div class="space-y-1.5">
                <Label for="lmb-tgl">Tanggal</Label>
                <Input
                  id="lmb-tgl"
                  v-model="lemburForm.tanggal"
                  type="date"
                  :max="todayStr"
                  required
                />
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-1.5">
                  <Label for="lmb-mulai">Jam Mulai</Label>
                  <Input id="lmb-mulai" v-model="lemburForm.mulai" type="time" required />
                </div>
                <div class="space-y-1.5">
                  <Label for="lmb-selesai">Jam Selesai</Label>
                  <Input id="lmb-selesai" v-model="lemburForm.selesai" type="time" required />
                </div>
              </div>

              <p class="text-xs text-muted-foreground">
                Durasi lembur:
                <strong class="text-foreground">{{ estimatedOvertimeHours.toLocaleString('id-ID') }} jam</strong>
              </p>

              <div class="space-y-1.5">
                <Label for="lmb-kerja">Uraian Pekerjaan</Label>
                <Textarea
                  id="lmb-kerja"
                  v-model="lemburForm.pekerjaan"
                  rows="3"
                  placeholder="Contoh: stok opname gudang dan rekap pesanan akhir bulan..."
                  required
                />
              </div>

              <div
                v-if="lemburFormError"
                class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
                <span>{{ lemburFormError }}</span>
              </div>

              <div
                v-if="lemburFormSuccess"
                class="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
              >
                <CheckCircle2 class="h-4 w-4 shrink-0 mt-0.5" />
                <span>{{ lemburFormSuccess }}</span>
              </div>

              <Button type="submit" class="w-full sm:w-auto gap-2" :disabled="lemburSaving">
                <Send class="h-4 w-4" />
                <span>{{ lemburSaving ? 'Mengirim...' : 'Kirim Lembur' }}</span>
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="pb-3">
            <CardTitle class="text-base">
              Riwayat Lembur Saya
            </CardTitle>
          </CardHeader>
          <CardContent class="p-0">
            <p
              v-if="!lemburData?.items?.length"
              class="px-5 py-6 text-center text-xs text-muted-foreground"
            >
              Belum ada riwayat pengajuan lembur.
            </p>
            <div v-else class="divide-y divide-border">
              <div
                v-for="item in lemburData.items"
                :key="item.id"
                class="flex items-start justify-between gap-3 px-5 py-3.5"
              >
                <div class="min-w-0 space-y-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <p class="text-sm font-semibold">
                      {{ formatTanggalId(item.tanggal, true) }}
                    </p>
                    <span class="text-xs tabular-nums text-muted-foreground">
                      · {{ formatJam(item.mulai) }}–{{ formatJam(item.selesai) }} ({{ item.jam }} jam)
                    </span>
                  </div>
                  <p class="text-xs text-foreground/90">
                    {{ item.pekerjaan }}
                  </p>
                  <p v-if="item.estimasiUpah > 0" class="text-xs font-medium text-primary">
                    Estimasi upah: {{ formatRupiah(item.estimasiUpah) }}
                  </p>
                </div>

                <div class="flex shrink-0 flex-col items-end gap-2">
                  <Badge variant="outline" :class="statusBadgeClass(item.status)">
                    {{ statusLabel(item.status) }}
                  </Badge>
                  <Button
                    v-if="item.status === 'menunggu'"
                    variant="ghost"
                    size="sm"
                    class="h-7 gap-1 px-2 text-xs text-destructive hover:text-destructive"
                    :disabled="lemburCancellingId === item.id"
                    @click="cancelLembur(item.id)"
                  >
                    <Trash2 class="h-3.5 w-3.5" />
                    <span>Batalkan</span>
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  </div>
</template>
