<script setup lang="ts">
import { useOnline } from '@vueuse/core'
import {
  BarChart3,
  CheckCircle2,
  FileText,
  Home,
  LogOut,
  Menu,
  NotebookPen,
  Settings,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-vue-next'

const route = useRoute()
const { user, clear } = useUserSession()
const isOnline = useOnline()
const menuOpen = ref(false)
const loggingOut = ref(false)

const isPemilik = computed(() => user.value?.role === 'pemilik')

const mainNav = [
  { label: 'Beranda', to: '/', icon: Home },
  { label: 'Pengajuan', to: '/pengajuan', icon: FileText },
  { label: 'Catatan', to: '/catatan', icon: NotebookPen },
]

const ownerNav = [
  { label: 'Persetujuan', to: '/persetujuan', icon: CheckCircle2 },
  { label: 'Pegawai', to: '/pegawai', icon: Users },
  { label: 'Rekap & Gaji', to: '/rekap', icon: BarChart3 },
  { label: 'Pengaturan', to: '/pengaturan', icon: Settings },
]

const allNav = computed(() => (isPemilik.value ? [...mainNav, ...ownerNav] : mainNav))

const pageTitle = computed(() => {
  const matched = allNav.value.find(item => item.to === route.path)
  return matched?.label || 'HRIS Lite'
})

const userInitials = computed(() => {
  const name = user.value?.nama || 'HL'
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return 'HL'
  return words
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() || '')
    .join('')
})

function isActive(to: string) {
  if (to === '/') return route.path === '/'
  return route.path.startsWith(to)
}

async function handleLogout() {
  loggingOut.value = true
  try {
    await $fetch('/api/auth/logout', { method: 'POST' })
    await clear()
    menuOpen.value = false
    await navigateTo('/login')
  }
  finally {
    loggingOut.value = false
  }
}
</script>

<template>
  <div class="min-h-dvh bg-background md:flex">
    <!-- Desktop Sidebar -->
    <aside class="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-border md:bg-card md:sticky md:top-0 md:h-dvh">
      <div class="flex h-16 items-center gap-3 px-5 border-b border-border">
        <img
          src="/logo-mark.svg"
          alt="HRIS Lite"
          class="h-9 w-9 shrink-0 rounded-lg shadow-sm"
        >
        <div class="min-w-0">
          <p class="text-sm font-semibold leading-none tracking-tight text-foreground">
            HRIS Lite
          </p>
          <p class="mt-1 text-xs text-muted-foreground">
            Absensi &amp; Catatan
          </p>
        </div>
      </div>

      <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div class="space-y-1">
          <p class="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Menu Utama
          </p>
          <NuxtLink
            v-for="item in mainNav"
            :key="item.to"
            :to="item.to"
            class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
            :class="isActive(item.to)
              ? 'bg-accent text-accent-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'"
          >
            <component :is="item.icon" class="h-4 w-4 shrink-0" />
            <span>{{ item.label }}</span>
          </NuxtLink>
        </div>

        <div v-if="isPemilik" class="space-y-1">
          <p class="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Pemilik
          </p>
          <NuxtLink
            v-for="item in ownerNav"
            :key="item.to"
            :to="item.to"
            class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
            :class="isActive(item.to)
              ? 'bg-accent text-accent-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'"
          >
            <component :is="item.icon" class="h-4 w-4 shrink-0" />
            <span>{{ item.label }}</span>
          </NuxtLink>
        </div>
      </nav>

      <div class="border-t border-border p-3 space-y-2">
        <div class="flex items-center gap-3 rounded-lg px-2 py-2">
          <Avatar class="h-9 w-9">
            <AvatarImage v-if="user?.avatar" :src="user.avatar" :alt="user.nama" />
            <AvatarFallback class="bg-primary/10 text-primary text-xs font-semibold">
              {{ userInitials }}
            </AvatarFallback>
          </Avatar>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium text-foreground">
              {{ user?.nama }}
            </p>
            <p class="truncate text-xs text-muted-foreground capitalize">
              {{ user?.jabatan || user?.role }}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          class="w-full justify-start gap-2 text-muted-foreground hover:text-destructive"
          :disabled="loggingOut"
          @click="handleLogout"
        >
          <LogOut class="h-4 w-4" />
          <span>Keluar</span>
        </Button>
        <p class="px-2 pt-1 text-[10px] leading-snug text-muted-foreground/80">
          Dikembangkan oleh Saiful Anwar
        </p>
      </div>
    </aside>

    <!-- Main Content Area -->
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- Mobile Header -->
      <header class="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/80 md:hidden pt-safe">
        <div class="flex items-center gap-2.5 min-w-0">
          <img
            src="/logo-mark.svg"
            alt="HRIS Lite"
            class="h-8 w-8 shrink-0 rounded-lg shadow-sm"
          >
          <span class="truncate text-base font-semibold tracking-tight text-foreground">
            {{ pageTitle }}
          </span>
        </div>

        <div class="flex items-center gap-2">
          <Badge
            :variant="isOnline ? 'secondary' : 'destructive'"
            class="gap-1 px-2 py-0.5 text-[11px] font-medium"
          >
            <Wifi v-if="isOnline" class="h-3 w-3 text-emerald-600" />
            <WifiOff v-else class="h-3 w-3" />
            <span>{{ isOnline ? 'Online' : 'Offline' }}</span>
          </Badge>

          <Sheet v-model:open="menuOpen">
            <SheetTrigger as-child>
              <Button variant="ghost" size="icon" class="h-9 w-9" aria-label="Buka menu">
                <Menu class="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" class="w-72 flex flex-col">
              <SheetHeader class="text-left">
                <SheetTitle class="flex items-center gap-2.5">
                  <Avatar class="h-9 w-9">
                    <AvatarImage v-if="user?.avatar" :src="user.avatar" :alt="user.nama" />
                    <AvatarFallback class="bg-primary/10 text-primary text-xs font-semibold">
                      {{ userInitials }}
                    </AvatarFallback>
                  </Avatar>
                  <div class="min-w-0">
                    <p class="truncate text-sm font-semibold">
                      {{ user?.nama }}
                    </p>
                    <p class="truncate text-xs font-normal text-muted-foreground">
                      {{ user?.email }}
                    </p>
                  </div>
                </SheetTitle>
                <SheetDescription class="capitalize">
                  Peran: {{ user?.role }}
                </SheetDescription>
              </SheetHeader>

              <Separator class="my-3" />

              <nav class="flex-1 space-y-1">
                <NuxtLink
                  v-for="item in allNav"
                  :key="item.to"
                  :to="item.to"
                  class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
                  :class="isActive(item.to)
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'"
                  @click="menuOpen = false"
                >
                  <component :is="item.icon" class="h-4 w-4 shrink-0" />
                  <span>{{ item.label }}</span>
                </NuxtLink>
              </nav>

              <Separator class="my-3" />

              <Button
                variant="outline"
                class="w-full justify-start gap-2 text-destructive border-destructive/20 hover:bg-destructive/10 hover:text-destructive"
                :disabled="loggingOut"
                @click="handleLogout"
              >
                <LogOut class="h-4 w-4" />
                <span>Keluar</span>
              </Button>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <!-- Desktop Top Bar -->
      <header class="hidden md:flex h-16 items-center justify-between border-b border-border bg-card/80 px-6 backdrop-blur">
        <div>
          <h1 class="text-lg font-semibold tracking-tight text-foreground">
            {{ pageTitle }}
          </h1>
        </div>
        <div class="flex items-center gap-3">
          <Badge :variant="isOnline ? 'secondary' : 'destructive'" class="gap-1.5">
            <Wifi v-if="isOnline" class="h-3.5 w-3.5 text-emerald-600" />
            <WifiOff v-else class="h-3.5 w-3.5" />
            <span>{{ isOnline ? 'Terhubung' : 'Offline' }}</span>
          </Badge>
        </div>
      </header>

      <!-- Offline Banner -->
      <div
        v-if="!isOnline"
        class="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800"
      >
        Anda sedang offline. Tampilan tetap terbuka, tetapi absen membutuhkan internet agar memakai jam server.
      </div>

      <!-- Page Body -->
      <main class="flex-1 w-full max-w-5xl mx-auto px-4 py-5 pb-24 md:px-6 md:py-6 md:pb-8">
        <slot />
      </main>
    </div>

    <!-- Mobile Bottom Navigation -->
    <AppBottomNav />
  </div>
</template>
