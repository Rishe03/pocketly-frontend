<script setup lang="ts">
import { isPastExpiry, useCashierStore } from '~/stores/cashier'
import type { CashierSlip } from '~/types/models'

// Every pending cash slip, newest first. Tapping one opens it on the counter.
definePageMeta({ layout: 'staff' })

const cashier = useCashierStore()
const loading = ref(false)
const error = ref('')
const filter = ref<'all' | CashierSlip['type']>('all')

async function load() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  const result = await cashier.loadQueue()
  loading.value = false
  if (!result.ok) error.value = result.message
}
onMounted(load)

const filters = [
  { value: 'all', label: 'All' },
  { value: 'cash-in', label: 'Cash-in' },
  { value: 'cash-out', label: 'Cash-out' }
] as const

const slips = computed(() => cashier.queue.filter(s => filter.value === 'all' || s.type === filter.value))
const count = (type: 'all' | CashierSlip['type']) => cashier.queue.filter(s => type === 'all' || s.type === type).length

// Expired slips cannot be processed, so the cashier can clear them from the list (with Undo)
const justCleared = ref<string[]>([])
function clearExpired() {
  justCleared.value = cashier.clearExpired()
}
function undoClear() {
  cashier.restore(justCleared.value)
  justCleared.value = []
}
const plural = (n: number) => `${n} expired ${n === 1 ? 'slip' : 'slips'}`
</script>

<template>
  <div>
    <div class="flex items-start gap-2.5">
      <div class="min-w-0 flex-1">
        <h1 class="text-[18px] font-bold text-[#0a0a0a] lg:text-[32px] lg:font-semibold lg:text-brand-900">
          Pending slips
        </h1>
        <p class="mt-0.5 text-[11px] text-[#4a5b73] lg:text-sm">
          Slips waiting for a cashier. They expire 24 hours after they are made.
        </p>
      </div>
      <button
        type="button"
        class="flex h-8.5 shrink-0 items-center gap-1.5 rounded-full bg-[#dde7f2] px-3 text-[11px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60 lg:text-sm"
        :disabled="loading"
        :aria-busy="loading"
        @click="load"
      >
        <UIcon
          name="i-lucide-refresh-cw"
          class="size-3.5"
          :class="loading ? 'animate-spin motion-reduce:animate-none' : ''"
          aria-hidden="true"
        />
        Refresh
      </button>
    </div>

    <fieldset class="mt-3.5">
      <legend class="sr-only">
        Show
      </legend>
      <div class="flex gap-1.5">
        <label
          v-for="f in filters"
          :key="f.value"
          class="flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[11px] font-semibold has-focus-visible:outline-2s-[:focus-visible]:outline-offset-2 has-focus-visible:outline-brand-700 lg:text-sm"
          :class="filter === f.value ? 'bg-brand-700 text-white' : 'bg-white text-[#123a63]'"
        >
          <input
            v-model="filter"
            type="radio"
            name="slip-filter"
            :value="f.value"
            class="sr-only"
          >
          {{ f.label }}
          <span
            v-if="cashier.queueLoaded"
            class="opacity-80"
          >({{ count(f.value) }})</span>
        </label>
      </div>
    </fieldset>

    <div
      v-if="cashier.expiredInQueue.length || justCleared.length"
      class="mt-3 flex items-center gap-2.5 rounded-[12px] bg-white px-3.5 py-2.5 text-[11px] text-[#4a5b73] lg:text-sm"
    >
      <p
        class="min-w-0 flex-1"
        role="status"
      >
        <template v-if="justCleared.length">
          Cleared {{ plural(justCleared.length) }} from this list.
        </template>
        <template v-else>
          {{ plural(cashier.expiredInQueue.length) }} can no longer be processed.
        </template>
      </p>
      <button
        v-if="justCleared.length"
        type="button"
        class="h-8 shrink-0 rounded-full px-3 font-bold text-[#123a63] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        @click="undoClear"
      >
        Undo
      </button>
      <button
        v-else
        type="button"
        class="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#fdecea] px-3 font-bold text-[#7a1a12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        @click="clearExpired"
      >
        <UIcon
          name="i-lucide-trash-2"
          class="size-3.5"
          aria-hidden="true"
        />
        Clear expired
      </button>
    </div>

    <p
      v-if="error"
      role="alert"
      class="mt-3.5 rounded-[10px] bg-[#fdecea] px-3.5 py-2.5 text-[11px] font-medium text-[#7a1a12] lg:text-sm"
    >
      {{ error }}
    </p>

    <p
      v-else-if="loading && !cashier.queueLoaded"
      role="status"
      class="mt-6 text-center text-[11px] text-[#4a5b73] lg:text-sm"
    >
      Loading slips…
    </p>

    <div
      v-else-if="cashier.queueLoaded && !slips.length"
      class="mt-4 rounded-[20px] bg-white px-4.5 py-7 text-center"
    >
      <UIcon
        name="i-lucide-check"
        class="mx-auto size-7 text-[#1d6b45]"
        aria-hidden="true"
      />
      <p class="mt-1.5 text-[13px] font-bold text-[#0a0a0a] lg:text-sm">
        No pending slips
      </p>
      <p class="mt-0.5 text-[11px] text-[#4a5b73] lg:text-sm">
        New requests appear here after you refresh.
      </p>
    </div>

    <ul
      v-else-if="slips.length"
      class="mt-3.5 flex flex-col gap-2"
      aria-label="Pending slips"
    >
      <li
        v-for="slip in slips"
        :key="slip.reference"
      >
        <NuxtLink
          :to="{ path: '/cashier', query: { ref: slip.reference } }"
          class="flex items-center gap-3 rounded-[16px] bg-white px-3.5 py-3 hover:bg-[#f7f9fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        >
          <span
            class="grid size-9 shrink-0 place-items-center rounded-full"
            :class="slip.type === 'cash-in' ? 'bg-[#e2f3ea] text-[#1d6b45]' : 'bg-[#fff4db] text-[#6b4300]'"
          >
            <UIcon
              :name="slip.type === 'cash-in' ? 'i-lucide-arrow-down' : 'i-lucide-arrow-up'"
              class="size-4.5"
              aria-hidden="true"
            />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block truncate font-mono text-[12px] font-semibold text-brand-900 lg:text-sm">{{ slip.reference }}</span>
            <span class="block truncate text-[10px] text-[#4a5b73] lg:text-xs">
              {{ slip.type === 'cash-in' ? 'Cash-in' : 'Cash-out' }}<template v-if="slip.customerName"> · {{ slip.customerName }}</template>
              <template v-if="slip.createdAt"> · {{ formatDateTime(slip.createdAt) }}</template>
            </span>
          </span>
          <span class="shrink-0 text-right">
            <span class="block text-[13px] font-bold text-[#0a0a0a] lg:text-sm">{{ formatPesoExact(slip.amount) }}</span>
            <span
              v-if="isPastExpiry(slip)"
              class="block text-[10px] font-semibold text-[#7a1a12] lg:text-xs"
            >Expired</span>
          </span>
          <UIcon
            name="i-lucide-chevron-right"
            class="size-4 shrink-0 text-[#8a97a8]"
            aria-hidden="true"
          />
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>
