<script setup lang="ts">
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  X,
} from 'lucide-vue-next'
import {
  formatJam,
  formatRupiah,
  formatTanggalId,
  getApiErrorMessage,
  statusBadgeClass,
  statusLabel,
} from '~/utils/format'

definePageMeta({
  requiresPemilik: true,
})

const filterStatus = ref<'menunggu' | 'semua'>('menunggu')

const {
  data: izinData,
  error: izinError,
  refresh: refreshIzin,
} = await useFetch('/api/izin', {
  retry: 0,
})

const {
  data: koreksiData,
  refresh: refreshKoreksi,
} = await useFetch('/api/koreksi', {
  retry: 0,
})

const {
  data: lemburData,
  refresh: refreshLembur,
} = await useFetch('/api/lembur', {
  retry: 0,
})

const actingKey = ref<string | null>(null)
const bannerError = ref('')
const bannerSuccess = ref('')

const izinItems = computed(() => {
  const list = izinData.value?.items ?? []
  return filterStatus.value === 'menunggu'
    ? list.filter(i => i.status === 'menunggu')
    : list
})

const koreksiItems = computed(() => {
  const list = koreksiData.value?.items ?? []
  return filterStatus.value === 'menunggu'
    ? list.filter(i => i.status === 'menunggu')
    : list
})

const lemburItems = computed(() => {
  const list = lemburData.value?.items ?? []
  return filterStatus.value === 'menunggu'
    ? list.filter(i => i.status === 'menunggu')
    : list
})

const pendingIzinCount = computed(() =>
  (izinData.value?.items ?? []).filter(i => i.status === 'menunggu').length,
)

const pendingKoreksiCount = computed(() =>
  (koreksiData.value?.items ?? []).filter(i => i.status === 'menunggu').length,
)

const pendingLemburCount = computed(() =>
  (lemburData.value?.items ?? []).filter(i => i.status === 'menunggu').length,
)

async function decide(type: 'izin' | 'koreksi' | 'lembur', id: string, status: 'disetujui' | 'ditolak') {
  bannerError.value = ''
  bannerSuccess.value = ''
  actingKey.value = `${type}-${id}-${status}`
  try {
    await $fetch(`/api/${type}/${id}`, {
      method: 'PATCH',
      body: { status },
    })
    const labelMap = {
      izin: 'izin/cuti',
      koreksi: 'koreksi absen',
      lembur: 'lembur',
    }
    bannerSuccess.value = status === 'disetujui'
      ? `Pengajuan ${labelMap[type]} disetujui.`
      : `Pengajuan ${labelMap[type]} ditolak.`
    if (type === 'izin') await refreshIzin()
    else if (type === 'koreksi') await refreshKoreksi()
    else await refreshLembur()
  }
  catch (err: any) {
    bannerError.value = getApiErrorMessage(err, 'Gagal memproses persetujuan.')
  }
  finally {
    actingKey.value = null
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 class="text-xl font-bold tracking-tight text-foreground">
          Persetujuan
        </h2>
        <p class="text-sm text-muted-foreground">
          Setujui atau tolak pengajuan izin, sakit, cuti, koreksi absen, dan lembur pegawai.
        </p>
      </div>

      <div class="flex items-center gap-2">
        <Button
          size="sm"
          :variant="filterStatus === 'menunggu' ? 'default' : 'outline'"
          @click="filterStatus = 'menunggu'"
        >
          Menunggu
        </Button>
        <Button
          size="sm"
          :variant="filterStatus === 'semua' ? 'default' : 'outline'"
          @click="filterStatus = 'semua'"
        >
          Semua
        </Button>
      </div>
    </div>

    <Card v-if="izinError" class="border-amber-300 bg-amber-50/70">
      <CardContent class="flex items-start gap-3 p-4 text-xs text-amber-900">
        <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
        <span>{{ getApiErrorMessage(izinError, 'Database belum siap. Hubungkan DATABASE_URL terlebih dahulu.') }}</span>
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

      <Tabs default-value="izin" class="w-full">
        <TabsList class="grid w-full grid-cols-3">
          <TabsTrigger value="izin" class="gap-1.5">
            <span>Izin/Cuti</span>
            <Badge v-if="pendingIzinCount > 0" variant="secondary" class="px-1.5 py-0 text-[11px]">
              {{ pendingIzinCount }}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="koreksi" class="gap-1.5">
            <span>Koreksi</span>
            <Badge v-if="pendingKoreksiCount > 0" variant="secondary" class="px-1.5 py-0 text-[11px]">
              {{ pendingKoreksiCount }}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="lembur" class="gap-1.5">
            <span>Lembur</span>
            <Badge v-if="pendingLemburCount > 0" variant="secondary" class="px-1.5 py-0 text-[11px]">
              {{ pendingLemburCount }}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="izin" class="mt-4 space-y-3">
          <Card v-if="izinItems.length === 0">
            <CardContent class="py-10 text-center text-sm text-muted-foreground">
              Tidak ada pengajuan izin/cuti {{ filterStatus === 'menunggu' ? 'yang menunggu' : '' }}.
            </CardContent>
          </Card>

          <Card v-for="item in izinItems" :key="item.id">
            <CardContent class="p-4 space-y-3">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-sm font-semibold text-foreground">
                    {{ item.pegawaiNama }}
                  </p>
                  <p class="text-xs text-muted-foreground capitalize">
                    {{ item.jenis }} · {{ item.jumlahHari }} hari · {{ formatTanggalId(item.dari) }}
                    <span v-if="item.dari !== item.sampai">– {{ formatTanggalId(item.sampai) }}</span>
                  </p>
                </div>
                <Badge variant="outline" :class="statusBadgeClass(item.status)" class="shrink-0">
                  {{ statusLabel(item.status) }}
                </Badge>
              </div>

              <p class="rounded-lg bg-muted/40 p-2.5 text-xs text-foreground">
                {{ item.alasan }}
              </p>

              <a
                v-if="item.lampiranUrl"
                :href="item.lampiranUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-block text-xs font-medium text-primary hover:underline"
              >
                Lihat Lampiran
              </a>

              <div v-if="item.status === 'menunggu'" class="grid grid-cols-2 gap-2 pt-1">
                <Button
                  size="sm"
                  class="gap-1.5"
                  :disabled="actingKey !== null"
                  @click="decide('izin', item.id, 'disetujui')"
                >
                  <Check class="h-4 w-4" />
                  <span>{{ actingKey === `izin-${item.id}-disetujui` ? 'Memproses...' : 'Setujui' }}</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  class="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                  :disabled="actingKey !== null"
                  @click="decide('izin', item.id, 'ditolak')"
                >
                  <X class="h-4 w-4" />
                  <span>{{ actingKey === `izin-${item.id}-ditolak` ? 'Memproses...' : 'Tolak' }}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="koreksi" class="mt-4 space-y-3">
          <Card v-if="koreksiItems.length === 0">
            <CardContent class="py-10 text-center text-sm text-muted-foreground">
              Tidak ada pengajuan koreksi absen {{ filterStatus === 'menunggu' ? 'yang menunggu' : '' }}.
            </CardContent>
          </Card>

          <Card v-for="item in koreksiItems" :key="item.id">
            <CardContent class="p-4 space-y-3">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-sm font-semibold text-foreground">
                    {{ item.pegawaiNama }}
                  </p>
                  <p class="text-xs text-muted-foreground">
                    {{ formatTanggalId(item.tanggal, true) }}
                  </p>
                </div>
                <Badge variant="outline" :class="statusBadgeClass(item.status)" class="shrink-0">
                  {{ statusLabel(item.status) }}
                </Badge>
              </div>

              <div class="flex flex-wrap items-center gap-2 rounded-lg bg-muted/40 p-2.5 text-xs tabular-nums">
                <span class="text-muted-foreground">
                  Lama: {{ formatJam(item.masukLama) }} / {{ formatJam(item.pulangLama) }}
                </span>
                <ArrowRight class="h-3.5 w-3.5 text-muted-foreground" />
                <span class="font-semibold text-foreground">
                  Baru: {{ formatJam(item.masukBaru ?? item.masukLama) }} / {{ formatJam(item.pulangBaru ?? item.pulangLama) }}
                </span>
              </div>

              <p class="text-xs text-foreground">
                {{ item.alasan }}
              </p>

              <div v-if="item.status === 'menunggu'" class="grid grid-cols-2 gap-2 pt-1">
                <Button
                  size="sm"
                  class="gap-1.5"
                  :disabled="actingKey !== null"
                  @click="decide('koreksi', item.id, 'disetujui')"
                >
                  <Check class="h-4 w-4" />
                  <span>{{ actingKey === `koreksi-${item.id}-disetujui` ? 'Memproses...' : 'Setujui' }}</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  class="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                  :disabled="actingKey !== null"
                  @click="decide('koreksi', item.id, 'ditolak')"
                >
                  <X class="h-4 w-4" />
                  <span>{{ actingKey === `koreksi-${item.id}-ditolak` ? 'Memproses...' : 'Tolak' }}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="lembur" class="mt-4 space-y-3">
          <Card v-if="lemburItems.length === 0">
            <CardContent class="py-10 text-center text-sm text-muted-foreground">
              Tidak ada pengajuan lembur {{ filterStatus === 'menunggu' ? 'yang menunggu' : '' }}.
            </CardContent>
          </Card>

          <Card v-for="item in lemburItems" :key="item.id">
            <CardContent class="p-4 space-y-3">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-sm font-semibold text-foreground">
                    {{ item.pegawaiNama }}
                  </p>
                  <p class="text-xs text-muted-foreground tabular-nums">
                    {{ formatTanggalId(item.tanggal, true) }} · {{ formatJam(item.mulai) }}–{{ formatJam(item.selesai) }} ({{ item.jam }} jam)
                  </p>
                </div>
                <Badge variant="outline" :class="statusBadgeClass(item.status)" class="shrink-0">
                  {{ statusLabel(item.status) }}
                </Badge>
              </div>

              <p class="rounded-lg bg-muted/40 p-2.5 text-xs text-foreground">
                {{ item.pekerjaan }}
              </p>

              <p v-if="item.estimasiUpah > 0" class="text-xs font-medium text-primary">
                Estimasi upah lembur: {{ formatRupiah(item.estimasiUpah) }}
              </p>

              <div v-if="item.status === 'menunggu'" class="grid grid-cols-2 gap-2 pt-1">
                <Button
                  size="sm"
                  class="gap-1.5"
                  :disabled="actingKey !== null"
                  @click="decide('lembur', item.id, 'disetujui')"
                >
                  <Check class="h-4 w-4" />
                  <span>{{ actingKey === `lembur-${item.id}-disetujui` ? 'Memproses...' : 'Setujui' }}</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  class="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                  :disabled="actingKey !== null"
                  @click="decide('lembur', item.id, 'ditolak')"
                >
                  <X class="h-4 w-4" />
                  <span>{{ actingKey === `lembur-${item.id}-ditolak` ? 'Memproses...' : 'Tolak' }}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </template>
  </div>
</template>
