<script setup lang="ts">
import {
  AlertCircle,
  CheckCircle2,
  Pencil,
  Phone,
  Plus,
  UserCheck,
  UserX,
  Users,
} from 'lucide-vue-next'
import { formatRupiah, formatTanggalId, getApiErrorMessage } from '~/utils/format'

definePageMeta({
  requiresPemilik: true,
})

interface PegawaiItem {
  id: string
  nama: string
  email: string
  role: 'pemilik' | 'pegawai'
  nik: string | null
  hp: string | null
  alamat: string | null
  jabatan: string | null
  tglMasuk: string
  gajiPokok: number
  jatahCuti: number
  kontakDarurat: string | null
  aktif: boolean
  cutiTerpakai: number
  cutiMenunggu: number
  sisaCuti: number
}

const { data, error, refresh } = await useFetch<{ year: number, items: PegawaiItem[] }>('/api/pegawai', {
  retry: 0,
})

const filter = ref<'semua' | 'aktif' | 'nonaktif'>('semua')
const dialogOpen = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const togglingId = ref<string | null>(null)
const modalError = ref('')
const bannerMessage = ref('')
const bannerError = ref('')

const todayStr = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date())

const form = reactive({
  nama: '',
  email: '',
  role: 'pegawai' as 'pemilik' | 'pegawai',
  nik: '',
  hp: '',
  alamat: '',
  jabatan: '',
  tglMasuk: todayStr,
  gajiPokok: 0,
  jatahCuti: 12,
  kontakDarurat: '',
  aktif: true,
})

const filteredItems = computed(() => {
  const list = data.value?.items ?? []
  if (filter.value === 'aktif') return list.filter(item => item.aktif)
  if (filter.value === 'nonaktif') return list.filter(item => !item.aktif)
  return list
})

function openCreate() {
  editingId.value = null
  modalError.value = ''
  Object.assign(form, {
    nama: '',
    email: '',
    role: 'pegawai',
    nik: '',
    hp: '',
    alamat: '',
    jabatan: '',
    tglMasuk: todayStr,
    gajiPokok: 0,
    jatahCuti: 12,
    kontakDarurat: '',
    aktif: true,
  })
  dialogOpen.value = true
}

function openEdit(item: PegawaiItem) {
  editingId.value = item.id
  modalError.value = ''
  Object.assign(form, {
    nama: item.nama,
    email: item.email,
    role: item.role,
    nik: item.nik || '',
    hp: item.hp || '',
    alamat: item.alamat || '',
    jabatan: item.jabatan || '',
    tglMasuk: item.tglMasuk,
    gajiPokok: item.gajiPokok,
    jatahCuti: item.jatahCuti,
    kontakDarurat: item.kontakDarurat || '',
    aktif: item.aktif,
  })
  dialogOpen.value = true
}

async function handleSave() {
  modalError.value = ''
  bannerError.value = ''
  bannerMessage.value = ''
  saving.value = true

  try {
    if (editingId.value) {
      await $fetch(`/api/pegawai/${editingId.value}`, {
        method: 'PATCH',
        body: { ...form },
      })
      bannerMessage.value = 'Data pegawai berhasil diperbarui.'
    }
    else {
      await $fetch('/api/pegawai', {
        method: 'POST',
        body: { ...form },
      })
      bannerMessage.value = 'Pegawai baru berhasil ditambahkan.'
    }
    dialogOpen.value = false
    await refresh()
  }
  catch (err: any) {
    modalError.value = getApiErrorMessage(err, 'Gagal menyimpan data pegawai.')
  }
  finally {
    saving.value = false
  }
}

async function toggleAktif(item: PegawaiItem) {
  bannerError.value = ''
  bannerMessage.value = ''
  togglingId.value = item.id
  try {
    await $fetch(`/api/pegawai/${item.id}`, {
      method: 'PATCH',
      body: { aktif: !item.aktif },
    })
    bannerMessage.value = `${item.nama} berhasil ${!item.aktif ? 'diaktifkan' : 'dinonaktifkan'}.`
    await refresh()
  }
  catch (err: any) {
    bannerError.value = getApiErrorMessage(err, 'Gagal mengubah status pegawai.')
  }
  finally {
    togglingId.value = null
  }
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 class="text-xl font-bold tracking-tight text-foreground">
          Data Pegawai
        </h2>
        <p class="text-sm text-muted-foreground">
          Kelola biodata, email akses login Google, gaji pokok, jatah cuti, dan status aktif.
        </p>
      </div>
      <Button class="gap-2 self-start sm:self-auto" :disabled="Boolean(error)" @click="openCreate">
        <Plus class="h-4 w-4" />
        <span>Tambah Pegawai</span>
      </Button>
    </div>

    <Card v-if="error" class="border-amber-300 bg-amber-50/70">
      <CardContent class="flex items-start gap-3 p-4 text-xs text-amber-900">
        <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
        <span>{{ getApiErrorMessage(error, 'Database belum siap. Hubungkan DATABASE_URL terlebih dahulu.') }}</span>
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
        v-if="bannerMessage"
        class="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
      >
        <CheckCircle2 class="h-4 w-4 shrink-0 mt-0.5" />
        <span>{{ bannerMessage }}</span>
      </div>

      <div class="flex items-center gap-2">
        <Button
          v-for="opt in (['semua', 'aktif', 'nonaktif'] as const)"
          :key="opt"
          size="sm"
          :variant="filter === opt ? 'default' : 'outline'"
          class="capitalize"
          @click="filter = opt"
        >
          {{ opt }}
        </Button>
        <span class="ml-auto text-xs text-muted-foreground">
          {{ filteredItems.length }} pegawai
        </span>
      </div>

      <Card v-if="filteredItems.length === 0">
        <CardContent class="flex flex-col items-center justify-center py-10 text-center text-sm text-muted-foreground">
          <Users class="h-8 w-8 mb-2 opacity-50" />
          <p>Belum ada data pegawai pada filter ini.</p>
        </CardContent>
      </Card>

      <div v-else class="grid gap-3 md:grid-cols-2">
        <Card v-for="item in filteredItems" :key="item.id" :class="!item.aktif ? 'opacity-75' : ''">
          <CardHeader class="pb-3">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <CardTitle class="text-base truncate">
                  {{ item.nama }}
                </CardTitle>
                <CardDescription class="truncate">
                  {{ item.email }}
                </CardDescription>
              </div>
              <div class="flex shrink-0 items-center gap-1.5">
                <Badge variant="secondary" class="capitalize">
                  {{ item.role }}
                </Badge>
                <Badge :variant="item.aktif ? 'outline' : 'destructive'" :class="item.aktif ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : ''">
                  {{ item.aktif ? 'Aktif' : 'Nonaktif' }}
                </Badge>
              </div>
            </div>
          </CardHeader>

          <CardContent class="space-y-3 text-xs">
            <div class="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-muted/40 p-3">
              <div>
                <p class="text-muted-foreground">
                  Jabatan
                </p>
                <p class="font-medium text-foreground">
                  {{ item.jabatan || '-' }}
                </p>
              </div>
              <div>
                <p class="text-muted-foreground">
                  Tanggal Masuk
                </p>
                <p class="font-medium text-foreground">
                  {{ formatTanggalId(item.tglMasuk) }}
                </p>
              </div>
              <div>
                <p class="text-muted-foreground">
                  Gaji Pokok
                </p>
                <p class="font-medium text-foreground">
                  {{ formatRupiah(item.gajiPokok) }}
                </p>
              </div>
              <div>
                <p class="text-muted-foreground">
                  Sisa Cuti ({{ data?.year }})
                </p>
                <p class="font-medium text-foreground">
                  {{ item.sisaCuti }} / {{ item.jatahCuti }} hari
                </p>
              </div>
            </div>

            <div v-if="item.hp || item.kontakDarurat" class="space-y-1 text-muted-foreground">
              <p v-if="item.hp" class="flex items-center gap-1.5">
                <Phone class="h-3.5 w-3.5" />
                <span>{{ item.hp }}</span>
              </p>
              <p v-if="item.kontakDarurat">
                Darurat: {{ item.kontakDarurat }}
              </p>
            </div>

            <div class="flex items-center gap-2 pt-1">
              <Button variant="outline" size="sm" class="flex-1 gap-1.5" @click="openEdit(item)">
                <Pencil class="h-3.5 w-3.5" />
                <span>Edit</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                class="gap-1.5"
                :class="item.aktif ? 'text-destructive hover:text-destructive' : 'text-emerald-700 hover:text-emerald-700'"
                :disabled="togglingId === item.id"
                @click="toggleAktif(item)"
              >
                <UserX v-if="item.aktif" class="h-3.5 w-3.5" />
                <UserCheck v-else class="h-3.5 w-3.5" />
                <span>{{ item.aktif ? 'Nonaktifkan' : 'Aktifkan' }}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </template>

    <!-- Create / Edit Dialog -->
    <Dialog v-model:open="dialogOpen">
      <DialogContent class="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ editingId ? 'Edit Data Pegawai' : 'Tambah Pegawai Baru' }}</DialogTitle>
          <DialogDescription>
            Email yang didaftarkan digunakan untuk login Google ke HRIS Lite.
          </DialogDescription>
        </DialogHeader>

        <form class="space-y-4 pt-2" @submit.prevent="handleSave">
          <div class="grid gap-3 sm:grid-cols-2">
            <div class="space-y-1.5 sm:col-span-2">
              <Label for="pg-nama">Nama Lengkap *</Label>
              <Input id="pg-nama" v-model="form.nama" required />
            </div>
            <div class="space-y-1.5 sm:col-span-2">
              <Label for="pg-email">Email Google *</Label>
              <Input id="pg-email" v-model="form.email" type="email" required />
            </div>
            <div class="space-y-1.5">
              <Label for="pg-role">Peran</Label>
              <select
                id="pg-role"
                v-model="form.role"
                class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="pegawai">
                  Pegawai
                </option>
                <option value="pemilik">
                  Pemilik
                </option>
              </select>
            </div>
            <div class="space-y-1.5">
              <Label for="pg-jabatan">Jabatan</Label>
              <Input id="pg-jabatan" v-model="form.jabatan" placeholder="Contoh: Kasir / Admin" />
            </div>
            <div class="space-y-1.5">
              <Label for="pg-nik">NIK</Label>
              <Input id="pg-nik" v-model="form.nik" />
            </div>
            <div class="space-y-1.5">
              <Label for="pg-hp">Nomor HP</Label>
              <Input id="pg-hp" v-model="form.hp" placeholder="08..." />
            </div>
            <div class="space-y-1.5">
              <Label for="pg-tgl">Tanggal Masuk *</Label>
              <Input id="pg-tgl" v-model="form.tglMasuk" type="date" required />
            </div>
            <div class="space-y-1.5">
              <Label for="pg-cuti">Jatah Cuti / Tahun</Label>
              <Input id="pg-cuti" v-model.number="form.jatahCuti" type="number" min="0" max="60" required />
            </div>
            <div class="space-y-1.5 sm:col-span-2">
              <Label for="pg-gaji">Gaji Pokok (Rp)</Label>
              <Input id="pg-gaji" v-model.number="form.gajiPokok" type="number" min="0" step="50000" required />
            </div>
            <div class="space-y-1.5 sm:col-span-2">
              <Label for="pg-alamat">Alamat</Label>
              <Textarea id="pg-alamat" v-model="form.alamat" rows="2" />
            </div>
            <div class="space-y-1.5 sm:col-span-2">
              <Label for="pg-darurat">Kontak Darurat</Label>
              <Input id="pg-darurat" v-model="form.kontakDarurat" placeholder="Nama & nomor HP keluarga" />
            </div>
          </div>

          <div
            v-if="modalError"
            class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
            <span>{{ modalError }}</span>
          </div>

          <DialogFooter class="gap-2 sm:gap-0">
            <Button type="button" variant="outline" @click="dialogOpen = false">
              Batal
            </Button>
            <Button type="submit" :disabled="saving">
              {{ saving ? 'Menyimpan...' : (editingId ? 'Simpan Perubahan' : 'Tambah Pegawai') }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </div>
</template>
