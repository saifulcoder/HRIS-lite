<script setup lang="ts">
import {
  AlertCircle,
  CheckCircle2,
  NotebookPen,
  Pencil,
  Send,
  Trash2,
} from 'lucide-vue-next'
import { formatTanggalId, formatWaktu, getApiErrorMessage } from '~/utils/format'

const { user } = useUserSession()
const isPemilik = computed(() => user.value?.role === 'pemilik')

const todayStr = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date())

const filterBulan = ref(todayStr.slice(0, 7))
const filterPegawaiId = ref('')

const queryParams = computed(() => ({
  bulan: filterBulan.value,
  ...(isPemilik.value && filterPegawaiId.value ? { pegawaiId: filterPegawaiId.value } : {}),
}))

const {
  data,
  error,
  refresh,
} = await useFetch('/api/catatan', {
  query: queryParams,
  retry: 0,
})

const { data: pegawaiData } = isPemilik.value
  ? await useFetch('/api/pegawai', { retry: 0 })
  : { data: ref(null) }

// Create form
const form = reactive({
  tanggal: todayStr,
  isi: '',
})
const saving = ref(false)
const formError = ref('')
const formSuccess = ref('')

// Edit state
const editingId = ref<string | null>(null)
const editText = ref('')
const editSaving = ref(false)
const deletingId = ref<string | null>(null)

async function submitCatatan() {
  formError.value = ''
  formSuccess.value = ''
  saving.value = true
  try {
    await $fetch('/api/catatan', {
      method: 'POST',
      body: {
        tanggal: form.tanggal,
        isi: form.isi,
      },
    })
    form.isi = ''
    formSuccess.value = 'Catatan harian berhasil disimpan.'
    await refresh()
  }
  catch (err: any) {
    formError.value = getApiErrorMessage(err, 'Gagal menyimpan catatan.')
  }
  finally {
    saving.value = false
  }
}

function startEdit(item: { id: string, isi: string }) {
  editingId.value = item.id
  editText.value = item.isi
  formError.value = ''
  formSuccess.value = ''
}

function cancelEdit() {
  editingId.value = null
  editText.value = ''
}

async function saveEdit(id: string) {
  formError.value = ''
  formSuccess.value = ''
  editSaving.value = true
  try {
    await $fetch(`/api/catatan/${id}`, {
      method: 'PATCH',
      body: { isi: editText.value },
    })
    editingId.value = null
    editText.value = ''
    formSuccess.value = 'Catatan berhasil diperbarui.'
    await refresh()
  }
  catch (err: any) {
    formError.value = getApiErrorMessage(err, 'Gagal memperbarui catatan.')
  }
  finally {
    editSaving.value = false
  }
}

async function deleteCatatan(id: string) {
  formError.value = ''
  formSuccess.value = ''
  deletingId.value = id
  try {
    await $fetch(`/api/catatan/${id}`, { method: 'DELETE' })
    formSuccess.value = 'Catatan berhasil dihapus.'
    await refresh()
  }
  catch (err: any) {
    formError.value = getApiErrorMessage(err, 'Gagal menghapus catatan.')
  }
  finally {
    deletingId.value = null
  }
}
</script>

<template>
  <div class="space-y-5">
    <div>
      <h2 class="text-xl font-bold tracking-tight text-foreground">
        Catatan Harian
      </h2>
      <p class="text-sm text-muted-foreground">
        Simpan ringkasan pekerjaan, kendala, atau kejadian penting setiap hari.
      </p>
    </div>

    <Card v-if="error" class="border-amber-300 bg-amber-50/70">
      <CardContent class="flex items-start gap-3 p-4 text-xs text-amber-900">
        <AlertCircle class="h-4 w-4 shrink-0 mt-0.5" />
        <span>{{ getApiErrorMessage(error, 'Database belum siap. Hubungkan DATABASE_URL terlebih dahulu.') }}</span>
      </CardContent>
    </Card>

    <template v-else>
      <!-- Write Note Form -->
      <Card>
        <CardHeader class="pb-3">
          <CardTitle class="text-base flex items-center gap-2">
            <NotebookPen class="h-4 w-4 text-primary" />
            <span>Tulis Catatan Harian</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form class="space-y-4" @submit.prevent="submitCatatan">
            <div class="space-y-1.5 sm:max-w-xs">
              <Label for="cat-tgl">Tanggal</Label>
              <Input
                id="cat-tgl"
                v-model="form.tanggal"
                type="date"
                :max="todayStr"
                required
              />
            </div>

            <div class="space-y-1.5">
              <Label for="cat-isi">Isi Catatan</Label>
              <Textarea
                id="cat-isi"
                v-model="form.isi"
                rows="3"
                placeholder="Tulis pekerjaan yang diselesaikan, kendala lapangan, atau kejadian penting..."
                required
              />
            </div>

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

            <Button type="submit" class="w-full sm:w-auto gap-2" :disabled="saving">
              <Send class="h-4 w-4" />
              <span>{{ saving ? 'Menyimpan...' : 'Simpan Catatan' }}</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      <!-- Filters -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div class="space-y-1.5">
          <Label for="filter-bulan" class="text-xs text-muted-foreground">Filter Bulan</Label>
          <Input id="filter-bulan" v-model="filterBulan" type="month" class="h-9 sm:w-44" />
        </div>

        <div v-if="isPemilik" class="space-y-1.5">
          <Label for="filter-pegawai" class="text-xs text-muted-foreground">Filter Pegawai</Label>
          <select
            id="filter-pegawai"
            v-model="filterPegawaiId"
            class="flex h-9 w-full sm:w-56 rounded-md border border-input bg-background px-3 py-1 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">
              Semua Pegawai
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
      </div>

      <!-- Notes Feed -->
      <Card v-if="!data?.items?.length">
        <CardContent class="flex flex-col items-center justify-center py-10 text-center text-sm text-muted-foreground">
          <NotebookPen class="h-8 w-8 mb-2 opacity-50" />
          <p>Belum ada catatan harian pada bulan ini.</p>
        </CardContent>
      </Card>

      <div v-else class="space-y-3">
        <Card v-for="item in data.items" :key="item.id">
          <CardContent class="p-4 space-y-2.5">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="text-sm font-semibold text-foreground">
                    {{ formatTanggalId(item.tanggal, true) }}
                  </p>
                  <Badge v-if="isPemilik" variant="secondary" class="text-[11px]">
                    {{ item.pegawaiNama }}
                  </Badge>
                </div>
                <p class="text-[11px] text-muted-foreground">
                  Dicatat pukul {{ formatWaktu(item.dibuatPada, data?.zonaWaktu) }}
                </p>
              </div>

              <div
                v-if="item.pegawaiId === user?.pegawaiId || isPemilik"
                class="flex shrink-0 items-center gap-1"
              >
                <Button
                  v-if="item.pegawaiId === user?.pegawaiId && editingId !== item.id"
                  variant="ghost"
                  size="icon"
                  class="h-8 w-8 text-muted-foreground hover:text-foreground"
                  aria-label="Edit catatan"
                  @click="startEdit(item)"
                >
                  <Pencil class="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  class="h-8 w-8 text-muted-foreground hover:text-destructive"
                  aria-label="Hapus catatan"
                  :disabled="deletingId === item.id"
                  @click="deleteCatatan(item.id)"
                >
                  <Trash2 class="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <div v-if="editingId === item.id" class="space-y-2 pt-1">
              <Textarea v-model="editText" rows="3" />
              <div class="flex items-center justify-end gap-2">
                <Button variant="outline" size="sm" @click="cancelEdit">
                  Batal
                </Button>
                <Button size="sm" :disabled="editSaving" @click="saveEdit(item.id)">
                  {{ editSaving ? 'Menyimpan...' : 'Simpan' }}
                </Button>
              </div>
            </div>

            <p v-else class="whitespace-pre-line text-sm leading-relaxed text-foreground/95">
              {{ item.isi }}
            </p>
          </CardContent>
        </Card>
      </div>
    </template>
  </div>
</template>
