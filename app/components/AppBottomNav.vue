<script setup lang="ts">
import {
  CheckCircle2,
  FileText,
  Home,
  NotebookPen,
  Settings,
} from 'lucide-vue-next'

const route = useRoute()
const { user } = useUserSession()

const isPemilik = computed(() => user.value?.role === 'pemilik')

const items = computed(() => {
  const base = [
    { label: 'Beranda', to: '/', icon: Home },
    { label: 'Pengajuan', to: '/pengajuan', icon: FileText },
    { label: 'Catatan', to: '/catatan', icon: NotebookPen },
  ]

  if (isPemilik.value) {
    return [
      ...base,
      { label: 'Setujui', to: '/persetujuan', icon: CheckCircle2 },
      { label: 'Setelan', to: '/pengaturan', icon: Settings },
    ]
  }

  return base
})

function isActive(to: string) {
  if (to === '/') return route.path === '/'
  return route.path.startsWith(to)
}
</script>

<template>
  <nav
    aria-label="Navigasi bawah"
    class="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85 md:hidden pb-safe"
  >
    <div
      class="mx-auto grid max-w-lg"
      :class="items.length === 5 ? 'grid-cols-5' : 'grid-cols-3'"
    >
      <NuxtLink
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        class="flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors"
        :class="isActive(item.to)
          ? 'text-primary'
          : 'text-muted-foreground hover:text-foreground'"
      >
        <div
          class="flex h-7 w-11 items-center justify-center rounded-full transition-colors"
          :class="isActive(item.to) ? 'bg-accent' : ''"
        >
          <component :is="item.icon" class="h-4.5 w-4.5" />
        </div>
        <span class="truncate">{{ item.label }}</span>
      </NuxtLink>
    </div>
  </nav>
</template>
