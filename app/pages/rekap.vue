<script setup lang="ts">
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  BarChart3,
  Calculator,
  CheckCircle2,
  Copy,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-vue-next'
import {
  buildWhatsappUrl,
  formatPeriodeId,
  formatRupiah,
  formatTanggalId,
  getApiErrorMessage,
} from '~/utils/format'

definePageMeta({
  requiresPemilik: true,
})

const todayStr = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date())

const periode = ref(todayStr.slice(0, 7))

const {
  data: rekapData,
  error: rekapError,
  refresh: refreshRekap,
} = await useFetch('/api/rekap/kehadiran', {
  query: computed(() => ({ bulan: periode.value })),
  retry: 0,
})

const {
  data: gajiData,
  refresh: refreshGaji,
} = await useFetch('/api/gaji', {
  query: computed(() => ({ periode: periode.value })),
  retry: 0,
})

const {
  data: kasbonData,
  refresh: refreshKasbon,
} = await useFetch('/api/kasbon', {
  retry: 0,
})

const { data: pegawaiData } = await useFetch('/api/pegawai', {
  retry: 0,
})

const bannerError = ref('')
const bannerSuccess = ref('')

// Gaji actions
const generating = ref(false)
const actingGajiId = ref<string | null>(null)
const copiedSlipId = ref<string | null>(null)

const editGajiOpen = ref(false)
const editGajiTarget = ref<{
  id: string
  pegawaiNama: string
  gajiPokok: number
  lembur: number
  potongan: number
  sisaKasbon: number
} | null>(null)
const editGajiForm = reactive({ lembur: 0, potongan: 0 })
const editGajiSaving = ref(false)

async function generatePayroll() {
  bannerError.value = ''
  bannerSuccess.value = ''
  generating.value = true
  try {
    const res = await $fetch<{ generatedCount: number, skippedFinalCount: number }>('/api/gaji/generate', {
      method: 'POST',
      body: { periode: periode.value },
    })
    bannerSuccess.value = `Draf gaji ${formatPeriodeId(periode.value)} dihitung (${res.generatedCount} pegawai${res.skippedFinalCount ? `, ${res.skippedFinalCount} dilewati karena sudah final/dibayar` : ''}).`
    await refreshGaji()
  }
  catch (err: any) {
    bannerError.value = getApiErrorMessage(err, 'Gagal menghitung draf gaji.')
  }
  finally {
    generating.value = false
  }
}

function openEditGaji(item: any) {
  editGajiTarget.value = item
  editGajiForm.lembur = item.lembur
  editGajiForm.potongan = item.potongan
  editGajiOpen.value = true
}

async function saveEditGaji() {
  if (!editGajiTarget.value) return
  bannerError.value = ''
  bannerSuccess.value = ''
  editGajiSaving.value = true
  try {
    await $fetch(`/api/gaji/${editGajiTarget.value.id}`, {
      method: 'PATCH',
      body: {
        lembur: editGajiForm.lembur,
        potongan: editGajiForm.potongan,
      },
    })
    editGajiOpen.value = false
    bannerSuccess.value = `Slip gaji ${editGajiTarget.value.pegawaiNama} diperbarui.`
    await refreshGaji()
  }
  catch (err: any) {
    bannerError.value = getApiErrorMessage(err, 'Gagal memperbarui slip gaji.')
  }
  finally {
    editGajiSaving.value = false
  }
}

async function updateGajiStatus(item: any, status: 'final' | 'dibayar') {
  bannerError.value = ''
  bannerSuccess.value = ''
  actingGajiId.value = item.id
  try {
    const res = await $fetch<{ kasbonDipotong: number }>(`/api/gaji/${item.id}`, {
      method: 'PATCH',
      body: {
        status,
        ...(status === 'final' ? { potongKasbonOtomatis: true } : {}),
      },
    })
    if (status === 'final') {
      bannerSuccess.value = res.kasbonDipotong > 0
        ? `Slip ${item.pegawaiNama} difinalisasi & kasbon otomatis dipotong ${formatRupiah(res.kasbonDipotong)}.`
        : `Slip ${item.pegawaiNama} berhasil difinalisasi.`
    }
    else {
      bannerSuccess.value = `Slip ${item.pegawaiNama} ditandai dibayar.`
    }
    await Promise.all([refreshGaji(), refreshKasbon()])
  }
  catch (err: any) {
    bannerError.value = getApiErrorMessage(err, 'Gagal memperbarui status gaji.')
  }
  finally {
    actingGajiId.value = null
  }
}

async function copySlipText(item: { id: string, slipText: string }) {
  try {
    await navigator.clipboard.writeText(item.slipText)
    copiedSlipId.value = item.id
    setTimeout(() => {
      if (copiedSlipId.value === item.id) copiedSlipId.value = null
    }, 2000)
  }
  catch {
    bannerError.value = 'Gagal menyalin teks slip gaji.'
  }
}

function gajiStatusClass(status: string): string {
  if (status === 'dibayar') return 'bg-emerald-100 text-emerald-800 border-emerald-200'
  if (status === 'final') return 'bg-sky-100 text-sky-800 border-sky-200'
  return 'bg-amber-100 text-amber-800 border-amber-200'
}

// Kasbon actions
const kasbonForm = reactive({
  pegawaiId: '',
  tanggal: todayStr,
  jumlah: 0,
  keterangan: '',
})
const kasbonSaving = ref(false)
const kasbonDeletingId = ref<string | null>(null)

const payDialogOpen = ref(false)
const payTarget = ref<{ id: string, pegawaiNama: string, sisa: number } | null>(null)
const payAmount = ref(0)
const paySaving = ref(false)

async function createKasbon() {
  bannerError.value = ''
  bannerSuccess.value = ''
  kasbonSaving.value = true
  try {
    await $fetch('/api/kasbon', {
      method: 'POST',
      body: {
        pegawaiId: kasbonForm.pegawaiId,
        tanggal: kasbonForm.tanggal,
        jumlah: kasbonForm.jumlah,
        keterangan: kasbonForm.keterangan || null,
      },
    })
    kasbonForm.jumlah = 0
    kasbonForm.keterangan = ''
    bannerSuccess.value = 'Kasbon berhasil dicatat.'
    await Promise.all([refreshKasbon(), refreshGaji()])
  }
  catch (err: any) {
    bannerError.value = getApiErrorMessage(err, 'Gagal mencatat kasbon.')
  }
  finally {
    kasbonSaving.value = false
  }
}

function openPayKasbon(item: { id: string, pegawaiNama: string, sisa: number }) {
  payTarget.value = item
  payAmount.value = item.sisa
  payDialogOpen.value = true
}

async function submitPayKasbon() {
  if (!payTarget.value) return
  bannerError.value = ''
  bannerSuccess.value = ''
  paySaving.value = true
  try {
    await $fetch(`/api/kasbon/${payTarget.value.id}`, {
      method: 'PATCH',
      body: { bayar: payAmount.value },
    })
    payDialogOpen.value = false
    bannerSuccess.value = `Pembayaran kasbon ${payTarget.value.pegawaiNama} berhasil dicatat.`
    await Promise.all([refreshKasbon(), refreshGaji()])
  }
  catch (err: any) {
    bannerError.value = getApiErrorMessage(err, 'Gagal mencatat pembayaran kasbon.')
  }
  finally {
    paySaving.value = false
  }
}

async function deleteKasbon(id: string) {
  bannerError.value = ''
  bannerSuccess.value = ''
  kasbonDeletingId.value = id
  try {
    await $fetch(`/api/kasbon/${id}`, { method: 'DELETE' })
    bannerSuccess.value = 'Catatan kasbon dihapus.'
    await Promise.all([refreshKasbon(), refreshGaji(), refreshRekap()])
  }
  catch (err: any) {
    bannerError.value = getApiErrorMessage(err, 'Gagal menghapus kasbon.')
  }
  finally {
    kasbonDeletingId.value = null
  }
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 class="text-xl font-bold tracking-tight text-foreground">
          Rekap &amp; Slip Gaji
        </h2>
        <p class="text-sm text-muted-foreground">
          Rekap kehadiran bulanan, perhitungan lembur, kasbon, dan slip gaji siap kirim ke WhatsApp.
        </p>
      </div>
      <div class="space-y-1">
        <Label for="rekap-periode" class="text-xs text-muted-foreground">Periode Bulan</Label>
        <Input id="rekap-periode" v-model="periode" type="month" class="h-9 sm:w-44" />
      </div>
    </div>

    <Card v-if="rekapError" class="border-amber-300 bg-amber-50/70">
      <CardContent class="flex items-start gap-3 p-4 text-xs text-amber-900">
        <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
        <span>{{ getApiErrorMessage(rekapError, 'Database belum siap. Hubungkan DATABASE_URL terlebih dahulu.') }}</span>
      </CardContent>
    </Card>

    <template v-else>
      <div
        v-if="bannerError"
        class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
      >
        <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
        <span>{{ bannerError }}</span>
      </div>

      <div
        v-if="bannerSuccess"
        class="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
      >
        <CheckCircle2 class="h-4 w-4 shrink-0 mt-0.5" />
        <span>{{ bannerSuccess }}</span>
      </div>

      <Tabs default-value="kehadiran" class="w-full">
        <TabsList class="grid w-full grid-cols-3">
          <TabsTrigger value="kehadiran">
            Kehadiran
          </TabsTrigger>
          <TabsTrigger value="gaji">
            Slip Gaji
          </TabsTrigger>
          <TabsTrigger value="kasbon">
            Kasbon
          </TabsTrigger>
        </TabsList>

        <!-- Tab Rekap Kehadiran -->
        <TabsContent value="kehadiran" class="mt-4 space-y-4">
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="secondary" class="gap-1.5">
              <BarChart3 class="h-3.5 w-3.5" />
              <span>{{ formatPeriodeId(periode) }}</span>
            </Badge>
            <Badge variant="outline">
              {{ rekapData?.totalHariKerja ?? 0 }} hari kerja dievaluasi
            </Badge>
            <Badge v-if="rekapData?.hariLibur?.length" variant="outline" class="border-slate-300">
              {{ rekapData.hariLibur.length }} hari libur
            </Badge>
          </div>

          <Card v-if="!rekapData?.items?.length">
            <CardContent class="py-10 text-center text-sm text-muted-foreground">
              Belum ada data pegawai untuk periode ini.
            </CardContent>
          </Card>

          <div v-else class="grid gap-3 md:grid-cols-2">
            <Card v-for="item in rekapData.items" :key="item.pegawaiId">
              <CardHeader class="pb-2">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle class="text-base">
                      {{ item.nama }}
                    </CardTitle>
                    <CardDescription>{{ item.jabatan || 'Pegawai' }}</CardDescription>
                  </div>
                  <Badge
                    v-if="item.luarRadius > 0"
                    variant="outline"
                    class="border-amber-300 bg-amber-50 text-amber-800 gap-1"
                  >
                    <AlertTriangle class="h-3 w-3" />
                    <span>{{ item.luarRadius }} luar radius</span>
                  </Badge>
                </div>
              </CardHeader>
              <CardContent class="space-y-3">
                <div class="grid grid-cols-3 gap-2 text-center text-xs">
                  <div class="rounded-lg bg-emerald-50 p-2">
                    <p class="text-emerald-700">
                      Hadir
                    </p>
                    <p class="mt-0.5 text-base font-bold text-emerald-900">
                      {{ item.hadir }}
                    </p>
                  </div>
                  <div class="rounded-lg bg-amber-50 p-2">
                    <p class="text-amber-700">
                      Telat
                    </p>
                    <p class="mt-0.5 text-base font-bold text-amber-900">
                      {{ item.terlambat }}
                    </p>
                  </div>
                  <div class="rounded-lg bg-red-50 p-2">
                    <p class="text-red-700">
                      Alpha
                    </p>
                    <p class="mt-0.5 text-base font-bold text-red-900">
                      {{ item.alpha }}
                    </p>
                  </div>
                  <div class="rounded-lg bg-sky-50 p-2">
                    <p class="text-sky-700">
                      Izin
                    </p>
                    <p class="mt-0.5 text-base font-bold text-sky-900">
                      {{ item.izin }}
                    </p>
                  </div>
                  <div class="rounded-lg bg-purple-50 p-2">
                    <p class="text-purple-700">
                      Sakit
                    </p>
                    <p class="mt-0.5 text-base font-bold text-purple-900">
                      {{ item.sakit }}
                    </p>
                  </div>
                  <div class="rounded-lg bg-teal-50 p-2">
                    <p class="text-teal-700">
                      Cuti
                    </p>
                    <p class="mt-0.5 text-base font-bold text-teal-900">
                      {{ item.cuti }}
                    </p>
                  </div>
                </div>

                <div class="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-xs">
                  <span class="text-muted-foreground">Lembur Disetujui</span>
                  <span class="font-semibold text-foreground">
                    {{ item.totalJamLembur }} jam · {{ formatRupiah(item.totalUpahLembur) }}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <!-- Tab Slip Gaji -->
        <TabsContent value="gaji" class="mt-4 space-y-4">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Card class="sm:flex-1">
              <CardContent class="flex items-center justify-between p-4">
                <div>
                  <p class="text-xs text-muted-foreground">
                    Total Gaji ({{ formatPeriodeId(periode) }})
                  </p>
                  <p class="text-xl font-bold text-foreground">
                    {{ formatRupiah(gajiData?.totalGaji ?? 0) }}
                  </p>
                </div>
                <Banknote class="h-7 w-7 text-primary/70" />
              </CardContent>
            </Card>

            <Button class="gap-2 h-11" :disabled="generating" @click="generatePayroll">
              <Calculator class="h-4 w-4" />
              <span>{{ generating ? 'Menghitung...' : 'Hitung / Perbarui Draf Gaji' }}</span>
            </Button>
          </div>

          <Card v-if="!gajiData?.items?.length">
            <CardContent class="py-10 text-center text-sm text-muted-foreground">
              Belum ada draf gaji untuk {{ formatPeriodeId(periode) }}. Klik <strong>Hitung / Perbarui Draf Gaji</strong>.
            </CardContent>
          </Card>

          <div v-else class="grid gap-3 md:grid-cols-2">
            <Card v-for="item in gajiData.items" :key="item.id">
              <CardHeader class="pb-3">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle class="text-base">
                      {{ item.pegawaiNama }}
                    </CardTitle>
                    <CardDescription>{{ item.pegawaiJabatan || 'Pegawai' }}</CardDescription>
                  </div>
                  <Badge variant="outline" :class="gajiStatusClass(item.status)" class="capitalize">
                    {{ item.status }}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent class="space-y-3 text-xs">
                <div class="space-y-1.5 rounded-lg bg-muted/40 p-3 tabular-nums">
                  <div class="flex justify-between">
                    <span class="text-muted-foreground">Gaji Pokok</span>
                    <span class="font-medium">{{ formatRupiah(item.gajiPokok) }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-muted-foreground">+ Lembur</span>
                    <span class="font-medium text-emerald-700">{{ formatRupiah(item.lembur) }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-muted-foreground">− Potongan</span>
                    <span class="font-medium text-destructive">{{ formatRupiah(item.potongan) }}</span>
                  </div>
                  <Separator class="my-1.5" />
                  <div class="flex justify-between text-sm font-bold text-foreground">
                    <span>Total Diterima</span>
                    <span>{{ formatRupiah(item.total) }}</span>
                  </div>
                </div>

                <p v-if="item.sisaKasbon > 0" class="text-[11px] text-amber-800">
                  Sisa kasbon aktif pegawai ini: <strong>{{ formatRupiah(item.sisaKasbon) }}</strong>
                </p>

                <div v-if="item.status === 'draf'" class="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" class="gap-1.5" @click="openEditGaji(item)">
                    <Pencil class="h-3.5 w-3.5" />
                    <span>Edit Potongan</span>
                  </Button>
                  <Button
                    size="sm"
                    class="flex-1 gap-1.5"
                    :disabled="actingGajiId === item.id"
                    @click="updateGajiStatus(item, 'final')"
                  >
                    <CheckCircle2 class="h-3.5 w-3.5" />
                    <span>{{ actingGajiId === item.id ? 'Memproses...' : 'Finalisasi' }}</span>
                  </Button>
                </div>

                <Button
                  v-else-if="item.status === 'final'"
                  size="sm"
                  class="w-full gap-1.5"
                  :disabled="actingGajiId === item.id"
                  @click="updateGajiStatus(item, 'dibayar')"
                >
                  <CheckCircle2 class="h-3.5 w-3.5" />
                  <span>{{ actingGajiId === item.id ? 'Memproses...' : 'Tandai Sudah Dibayar' }}</span>
                </Button>

                <div class="grid grid-cols-2 gap-2 pt-1">
                  <Button as-child variant="outline" size="sm" class="gap-1.5">
                    <a
                      :href="buildWhatsappUrl(item.pegawaiHp, item.slipText)"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle class="h-3.5 w-3.5 text-emerald-600" />
                      <span>Kirim WA</span>
                    </a>
                  </Button>
                  <Button variant="secondary" size="sm" class="gap-1.5" @click="copySlipText(item)">
                    <Copy class="h-3.5 w-3.5" />
                    <span>{{ copiedSlipId === item.id ? 'Tersalin!' : 'Salin Slip' }}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <!-- Tab Kasbon -->
        <TabsContent value="kasbon" class="mt-4 space-y-4">
          <Card>
            <CardContent class="flex items-center justify-between p-4">
              <div>
                <p class="text-xs text-muted-foreground">
                  Total Sisa Kasbon Aktif
                </p>
                <p class="text-xl font-bold text-foreground">
                  {{ formatRupiah(kasbonData?.totalSisa ?? 0) }}
                </p>
              </div>
              <Wallet class="h-7 w-7 text-primary/70" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader class="pb-3">
              <CardTitle class="text-base flex items-center gap-2">
                <Plus class="h-4 w-4 text-primary" />
                <span>Catat Kasbon Baru</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form class="grid gap-3 sm:grid-cols-2" @submit.prevent="createKasbon">
                <div class="space-y-1.5">
                  <Label for="kb-pegawai" class="text-xs">Pegawai</Label>
                  <select
                    id="kb-pegawai"
                    v-model="kasbonForm.pegawaiId"
                    required
                    class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="" disabled>
                      Pilih pegawai...
                    </option>
                    <option
                      v-for="emp in pegawaiData?.items ?? []"
                      :key="emp.id"
                      :value="emp.id"
                    >
                      {{ emp.nama }}
                    </option>
                  </select>
                </div>
                <div class="space-y-1.5">
                  <Label for="kb-tgl" class="text-xs">Tanggal</Label>
                  <Input id="kb-tgl" v-model="kasbonForm.tanggal" type="date" required />
                </div>
                <div class="space-y-1.5">
                  <Label for="kb-jumlah" class="text-xs">Jumlah (Rp)</Label>
                  <Input
                    id="kb-jumlah"
                    v-model.number="kasbonForm.jumlah"
                    type="number"
                    min="1000"
                    step="10000"
                    required
                  />
                </div>
                <div class="space-y-1.5">
                  <Label for="kb-ket" class="text-xs">Keterangan (opsional)</Label>
                  <Input id="kb-ket" v-model="kasbonForm.keterangan" placeholder="Keperluan mendesak..." />
                </div>
                <div class="sm:col-span-2 flex justify-end">
                  <Button type="submit" class="gap-1.5" :disabled="kasbonSaving">
                    <Plus class="h-4 w-4" />
                    <span>{{ kasbonSaving ? 'Menyimpan...' : 'Simpan Kasbon' }}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader class="pb-3">
              <CardTitle class="text-base">
                Riwayat Kasbon
              </CardTitle>
            </CardHeader>
            <CardContent class="p-0">
              <p v-if="!kasbonData?.items?.length" class="px-5 py-6 text-center text-xs text-muted-foreground">
                Belum ada catatan kasbon.
              </p>
              <div v-else class="divide-y divide-border">
                <div
                  v-for="item in kasbonData.items"
                  :key="item.id"
                  class="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div class="min-w-0 space-y-0.5">
                    <div class="flex flex-wrap items-center gap-2">
                      <p class="text-sm font-semibold text-foreground">
                        {{ item.pegawaiNama }}
                      </p>
                      <Badge
                        variant="outline"
                        :class="item.sisa <= 0
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-300'"
                      >
                        {{ item.sisa <= 0 ? 'Lunas' : 'Belum Lunas' }}
                      </Badge>
                    </div>
                    <p class="text-xs text-muted-foreground">
                      {{ formatTanggalId(item.tanggal) }} · Awal {{ formatRupiah(item.jumlah) }}
                      <span v-if="item.keterangan"> · {{ item.keterangan }}</span>
                    </p>
                    <p class="text-xs font-semibold text-foreground">
                      Sisa: {{ formatRupiah(item.sisa) }}
                    </p>
                  </div>

                  <div class="flex shrink-0 items-center gap-2">
                    <Button
                      v-if="item.sisa > 0"
                      variant="outline"
                      size="sm"
                      @click="openPayKasbon(item)"
                    >
                      Catat Bayar
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      class="h-8 w-8 text-muted-foreground hover:text-destructive"
                      aria-label="Hapus kasbon"
                      :disabled="kasbonDeletingId === item.id"
                      @click="deleteKasbon(item.id)"
                    >
                      <Trash2 class="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </template>

    <!-- Edit Gaji Dialog -->
    <Dialog v-model:open="editGajiOpen">
      <DialogContent class="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Edit Slip Gaji</DialogTitle>
          <DialogDescription>
            {{ editGajiTarget?.pegawaiNama }} · Gaji Pokok {{ formatRupiah(editGajiTarget?.gajiPokok ?? 0) }}
          </DialogDescription>
        </DialogHeader>
        <form class="space-y-4 pt-2" @submit.prevent="saveEditGaji">
          <div class="space-y-1.5">
            <Label for="eg-lembur">Lembur (Rp)</Label>
            <Input id="eg-lembur" v-model.number="editGajiForm.lembur" type="number" min="0" step="5000" required />
          </div>
          <div class="space-y-1.5">
            <Label for="eg-potongan">Potongan / Kasbon (Rp)</Label>
            <Input id="eg-potongan" v-model.number="editGajiForm.potongan" type="number" min="0" step="5000" required />
            <p v-if="editGajiTarget?.sisaKasbon" class="text-[11px] text-muted-foreground">
              Sisa kasbon aktif: {{ formatRupiah(editGajiTarget.sisaKasbon) }}. Potongan akan otomatis memotong kasbon saat difinalisasi.
            </p>
          </div>
          <DialogFooter class="gap-2 sm:gap-0">
            <Button type="button" variant="outline" @click="editGajiOpen = false">
              Batal
            </Button>
            <Button type="submit" :disabled="editGajiSaving">
              {{ editGajiSaving ? 'Menyimpan...' : 'Simpan' }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <!-- Pay Kasbon Dialog -->
    <Dialog v-model:open="payDialogOpen">
      <DialogContent class="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Catat Pembayaran Kasbon</DialogTitle>
          <DialogDescription>
            {{ payTarget?.pegawaiNama }} · Sisa saat ini {{ formatRupiah(payTarget?.sisa ?? 0) }}
          </DialogDescription>
        </DialogHeader>
        <form class="space-y-4 pt-2" @submit.prevent="submitPayKasbon">
          <div class="space-y-1.5">
            <Label for="pay-amount">Nominal Dibayar (Rp)</Label>
            <Input
              id="pay-amount"
              v-model.number="payAmount"
              type="number"
              min="1000"
              :max="payTarget?.sisa ?? 0"
              required
            />
          </div>
          <DialogFooter class="gap-2 sm:gap-0">
            <Button type="button" variant="outline" @click="payDialogOpen = false">
              Batal
            </Button>
            <Button type="submit" :disabled="paySaving">
              {{ paySaving ? 'Menyimpan...' : 'Simpan Pembayaran' }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </div>
</template>
