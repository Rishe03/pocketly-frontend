<script setup lang="ts">
import type { Transaction } from '~/mocks/accounts'

const props = defineProps<{ tx: Transaction }>()

const NuxtLink = resolveComponent('NuxtLink')

const icons = {
  in: 'i-lucide-arrow-up',
  out: 'i-lucide-arrow-down',
  transfer: 'i-lucide-arrow-left-right',
  bank: 'i-lucide-landmark',
  pocket: 'i-lucide-container'
} as const

const statusStyle = {
  completed: { label: 'Completed', cls: 'bg-[#a8e0c0] text-[#0f5132]' },
  pending: { label: 'Pending', cls: 'bg-[#fff4db] text-[#6b4300]' },
  failed: { label: 'Failed', cls: 'bg-[#ffb4a8] text-[#7a1a12]' },
  reversed: { label: 'Reversed', cls: 'bg-[#d9d9d9] text-black/70' },
  cancelled: { label: 'Cancelled', cls: 'bg-[#d9d9d9] text-black/70' }
} as const

// Failed, reversed and cancelled amounts are crossed out and carry no sign
const struck = computed(() => ['failed', 'reversed', 'cancelled'].includes(props.tx.status))
const amountText = computed(
  () => `${struck.value ? '' : props.tx.sign}${formatPesoExact(props.tx.amount)}`
)

const to = computed(() => {
  const t = props.tx
  if (!t.reference) return undefined
  if (t.category === 'cash-in') return `/cash-in/${t.reference}`
  if (t.sourceId !== undefined) return `/cash-out/${t.reference}` // cash-out or bank transfer
  if (t.peerMobile && t.sign === '-') return `/transfer/${t.reference}`
  return undefined
})
</script>

<template>
  <component
    :is="to ? NuxtLink : 'div'"
    :to="to"
    class="flex items-center gap-2.75 py-[10.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
  >
    <span class="grid size-[30px] shrink-0 place-items-center rounded-[10px] bg-[#e8eef7] text-[#4a5b73]">
      <UIcon
        :name="icons[tx.icon]"
        class="size-[15px]"
        aria-hidden="true"
      />
    </span>
    <div class="min-w-0 flex-1">
      <p class="flex items-center gap-[6px] text-[10px] font-medium text-[#4a5b73] lg:text-sm">
        <span class="min-w-0 truncate">{{ tx.title }}<template v-if="tx.detail"> • {{ tx.detail }}</template></span>
        <span
          class="inline-flex h-[18px] min-w-[49px] shrink-0 items-center justify-center rounded-[10px] px-2 text-[7px] font-semibold lg:text-[10px]"
          :class="statusStyle[tx.status].cls"
        >
          {{ statusStyle[tx.status].label }}
        </span>
      </p>
      <p class="text-[9px] font-light text-[#4a5b73] lg:text-xs">
        {{ formatDateTime(tx.at) }}
      </p>
    </div>
    <p
      class="shrink-0 text-[10px] font-medium text-black lg:text-sm"
      :class="{ 'line-through': struck }"
    >
      {{ amountText }}
    </p>
  </component>
</template>
