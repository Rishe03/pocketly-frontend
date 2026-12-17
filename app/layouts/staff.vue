<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { roleLabel } from '~/utils/roles'

// Cashier and admin screens: a header with who is logged in, the staff tabs and Log out.
// The same 1-minute idle logout as the customer screens applies: a counter device left alone logs out.
useIdleLogout()

const auth = useAuthStore()
const route = useRoute()

const tabs = computed(() => [
  { to: '/cashier', label: 'Counter', icon: 'i-lucide-scan-line' },
  { to: '/cashier/queue', label: 'Pending slips', icon: 'i-lucide-list-checks' },
  ...(auth.role === 'admin' ? [{ to: '/admin', label: 'Admin', icon: 'i-lucide-shield-check' }] : [])
])
// The Admin tab stays lit on the admin tool screens under it
const isActive = (to: string) => route.path === to || (to === '/admin' && route.path.startsWith('/admin/'))

const loggingOut = ref(false)
async function logout() {
  if (loggingOut.value) return
  loggingOut.value = true
  await auth.logout()
  loggingOut.value = false
}
</script>

<template>
  <div class="min-h-dvh bg-brand-50">
    <header class="bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-white">
      <div class="mx-auto flex w-full max-w-107.5 items-center gap-2.5 px-5 pb-3.5 pt-7 lg:max-w-6xl lg:gap-3 lg:px-10 lg:pb-4 lg:pt-6">
        <img
          src="~/assets/icons/logo.svg"
          alt=""
          class="size-8 shrink-0 lg:size-10"
        >
        <div class="min-w-0">
          <p class="text-[14px] font-black leading-4.5 lg:text-base lg:leading-5">
            POCKETLY <span class="font-semibold text-white/80">Counter</span>
          </p>
          <p class="truncate text-[10px] text-white/80 lg:text-xs">
            <span class="sr-only">Logged in as </span>{{ auth.user?.name || 'Staff' }}
            <span
              v-if="auth.role"
              class="ml-1 rounded-full bg-white/15 px-1.5 py-px text-[10px] font-semibold text-white lg:px-2 lg:text-xs"
            >{{ roleLabel(auth.role) }}</span>
          </p>
        </div>
        <button
          type="button"
          class="ml-auto flex h-8.5 shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[11px] font-bold hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60 lg:h-10 lg:px-4 lg:text-sm"
          :disabled="loggingOut"
          :aria-busy="loggingOut"
          @click="logout"
        >
          <UIcon
            name="i-lucide-log-out"
            class="size-3.5 lg:size-4.5"
            aria-hidden="true"
          />
          Log out
        </button>
      </div>

      <nav
        aria-label="Staff"
        class="mx-auto flex w-full max-w-107.5 gap-1 px-3.5 lg:max-w-6xl lg:px-10"
      >
        <NuxtLink
          v-for="tab in tabs"
          :key="tab.to"
          :to="tab.to"
          class="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-t-[10px] px-2 text-[11px] font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white lg:min-h-12 lg:flex-none lg:px-5 lg:text-sm"
          :class="isActive(tab.to) ? 'bg-brand-50 text-brand-900' : 'text-white/85 hover:bg-white/10'"
          :aria-current="isActive(tab.to) ? 'page' : undefined"
        >
          <UIcon
            :name="tab.icon"
            class="size-3.75 shrink-0 lg:size-5"
            aria-hidden="true"
          />
          {{ tab.label }}
        </NuxtLink>
      </nav>
    </header>

    <main class="mx-auto w-full max-w-107.5 px-5 pb-8 pt-5 lg:max-w-6xl lg:px-10 lg:pb-10 lg:pt-8">
      <slot />
    </main>
  </div>
</template>
