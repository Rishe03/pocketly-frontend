<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

definePageMeta({
  layout: 'focus',
  // Unknown request (for example after a refresh): start a new one
  middleware: (to) => {
    if (!useAccountStore().getRequest(String(to.params.ref))) return navigateTo('/cash-in')
  }
})

const route = useRoute()
const account = useAccountStore()

const tx = computed(() => account.getRequest(String(route.params.ref)))
const state = computed(() => {
  switch (tx.value?.status) {
    case 'completed':
      return 'completed'
    case 'failed':
      return 'rejected'
    case 'cancelled':
      return 'cancelled'
    default:
      return 'pending'
  }
})

const receiptOpen = ref(false)

const fullMobile = computed(() => {
  const d = tx.value?.mobile ?? ''
  return `+63 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`
})
const amountText = computed(() => formatPesoExact(tx.value?.amount ?? 0))

const view = {
  pending: {
    circle: 'bg-[#fff4db] text-[#6b4300]',
    icon: 'i-lucide-clock',
    title: 'Waiting for the cashier',
    note: 'Pay this amount in cash. Show the reference below.'
  },
  completed: {
    circle: 'bg-[linear-gradient(135deg,#153a6e,#2f5d8c)] text-white',
    icon: 'i-lucide-check',
    title: 'Cash-in received',
    note: 'Added to your Main Balance'
  },
  rejected: {
    circle: 'bg-[#ffe5e2] text-[#7a1a12]',
    icon: 'i-lucide-triangle-alert',
    title: 'Cashier rejected it',
    note: 'The cashier could not process this request. No money was added. If you already paid, contact support.'
  },
  cancelled: {
    circle: 'bg-[#e3e9f4] text-[#4a5b73]',
    icon: 'i-lucide-x',
    title: 'Request cancelled',
    note: 'You cancelled this cash-in request. Do not pay the cashier with this code.'
  }
} as const

const rows = computed(() => {
  const t = tx.value
  if (!t) return []
  if (state.value === 'completed') {
    return [
      { label: 'New Main Balance', value: formatPesoExact(t.balanceAfter ?? account.balance) },
      { label: 'Method', value: 'Partner cashier' },
      { label: 'Cashed in to', value: fullMobile.value },
      { label: 'Reference', value: t.reference ?? '' }
    ]
  }
  if (state.value === 'pending') {
    return [
      { label: 'Status', value: 'Pending' },
      { label: 'Amount to pay', value: amountText.value },
      { label: 'Cashed in to', value: fullMobile.value },
      { label: 'Reference', value: t.reference ?? '' }
    ]
  }
  return [
    state.value === 'rejected'
      ? { label: 'Status', value: 'Rejected', tone: 'danger' as const }
      : { label: 'Status', value: 'Cancelled' },
    { label: 'Amount', value: amountText.value },
    { label: 'Reference', value: t.reference ?? '' },
    { label: 'Money taken', value: '₱0.00' }
  ]
})

const receiptRows = computed(() => {
  const t = tx.value
  if (!t) return []
  return [
    { label: 'Status', value: 'Completed' },
    { label: 'Amount', value: amountText.value },
    { label: 'Fee', value: '₱0.00' },
    { label: 'Method', value: 'Partner cashier' },
    { label: 'Cashed in to', value: fullMobile.value },
    { label: 'New Main Balance', value: formatPesoExact(t.balanceAfter ?? account.balance) },
    { label: 'Requested', value: formatDateTime(t.at) },
    { label: 'Reference', value: t.reference ?? '' }
  ]
})

const showAmount = computed(() => state.value === 'completed' || state.value === 'pending')
const showStep = computed(() => state.value === 'completed' || state.value === 'pending')

const message = ref('')
function resolve(outcome: 'confirm' | 'reject') {
  const result = account.resolveCashIn(String(route.params.ref), outcome)
  message.value = result.ok ? '' : result.message
}
function cancel() {
  const result = account.cancelCashIn(String(route.params.ref))
  message.value = result.ok ? '' : result.message
}

const primaryCls
  = 'flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99]'
const linkCls
  = 'mt-[20px] block w-full text-center text-[12px] font-semibold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]'
</script>

<template>
  <div
    v-if="tx"
    class="flex flex-1 flex-col"
  >
    <div class="pt-[12px]">
      <FeaturesScreenHeader
        title="Cash-in"
        back-to="/"
        back-label="Back to Home"
      >
        <span
          v-if="showStep"
          class="mr-[8px] text-[10px] font-medium text-[#123a63]"
        >Step 2 of 2</span>
      </FeaturesScreenHeader>
    </div>

    <div
      class="mt-[20px] grid size-[92px] place-items-center self-center rounded-full"
      :class="view[state].circle"
    >
      <UIcon
        :name="view[state].icon"
        class="size-[44px]"
        aria-hidden="true"
      />
    </div>

    <div
      role="status"
      class="text-center"
    >
      <h1
        class="font-bold text-[#0a0a0a]"
        :class="showAmount ? 'mt-[20px] text-[20px]' : 'mt-[18px] text-[18px]'"
      >
        {{ view[state].title }}
      </h1>
      <p
        v-if="showAmount"
        class="mt-[4px] text-[35px] font-bold leading-[52px] text-black"
      >
        {{ amountText }}
      </p>
      <p
        class="text-[#123a63]"
        :class="showAmount ? 'mt-[3px] px-[40px] text-[10px] font-light' : 'mt-[8px] px-[36px] text-[11px]'"
      >
        {{ view[state].note }}
      </p>
    </div>

    <UiSummaryCard
      :rows="rows"
      :large="!showAmount"
      :class="showAmount ? 'mt-[23px]' : 'mt-[24px]'"
    />

    <!-- Demo: there is no backend, so you act as the cashier -->
    <section
      v-if="state === 'pending'"
      aria-label="Demo controls"
      class="mx-[22px] mt-[20px] rounded-[25px] border border-dashed border-[#123a63]/30 p-[16px]"
    >
      <p class="text-[10px] font-semibold text-[#123a63]">
        Demo only: act as the partner cashier
      </p>
      <div class="mt-[10px] grid grid-cols-2 gap-[10px]">
        <button
          type="button"
          class="h-[34px] rounded-[10px] bg-[#e3f1ea] text-[11px] font-bold text-[#0f5132] focus-visible:outline-2 focus-visible:outline-[#153a6e]"
          @click="resolve('confirm')"
        >
          Cashier confirms
        </button>
        <button
          type="button"
          class="h-[34px] rounded-[10px] bg-[#fdecea] text-[11px] font-bold text-[#7a1a12] focus-visible:outline-2 focus-visible:outline-[#153a6e]"
          @click="resolve('reject')"
        >
          Cashier rejects
        </button>
      </div>
      <p
        v-if="message"
        role="alert"
        class="mt-2 text-[9px] font-medium text-[#b3261e]"
      >
        {{ message }}
      </p>
    </section>

    <div class="mt-auto px-[59px] pb-[18px] pt-8 lg:mt-8">
      <template v-if="state === 'completed'">
        <NuxtLink
          to="/"
          :class="primaryCls"
        >Done</NuxtLink>
        <button
          type="button"
          :class="linkCls"
          @click="receiptOpen = true"
        >
          View receipt
        </button>
      </template>

      <template v-else-if="state === 'pending'">
        <button
          type="button"
          class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,rgba(11,21,59,0.5)_0%,rgba(21,58,110,0.5)_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
          @click="cancel"
        >
          Cancel request
        </button>
        <NuxtLink
          to="/"
          :class="linkCls"
        >Back to Home</NuxtLink>
      </template>

      <template v-else>
        <NuxtLink
          to="/cash-in"
          :class="primaryCls"
        >Make a new request</NuxtLink>
        <NuxtLink
          :to="{ path: '/support', query: { ref: String(route.params.ref) } }"
          :class="linkCls"
        >Contact support</NuxtLink>
      </template>
    </div>

    <UiBottomSheet
      v-model:open="receiptOpen"
      label="Cash-in receipt"
    >
      <div class="pb-[24px]">
        <div class="flex items-center justify-between pl-[32px] pr-[12px] pt-[28px]">
          <h2 class="text-[15px] font-semibold text-[#0b153b]">
            Cash-in receipt
          </h2>
          <button
            type="button"
            aria-label="Close"
            class="grid size-[40px] place-items-center rounded-full text-[#0b153b] focus-visible:outline-2 focus-visible:outline-[#153a6e]"
            @click="receiptOpen = false"
          >
            <UIcon
              name="i-lucide-x"
              class="size-5"
              aria-hidden="true"
            />
          </button>
        </div>
        <UiSummaryCard
          :rows="receiptRows"
          class="mt-[8px] bg-[#f2f5f8]"
        />
      </div>
    </UiBottomSheet>
  </div>
</template>
