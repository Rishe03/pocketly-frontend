<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { formatAccountNumber } from '~/utils/names'

definePageMeta({
  layout: 'focus',
  // Unknown request (for example after a refresh): start a new one
  middleware: (to) => {
    if (!useAccountStore().getRequest(String(to.params.ref))) return navigateTo('/cash-in')
  }
})

const route = useRoute()
const account = useAccountStore()
const busy = ref(false) // a request is on its way: block a second tap

const tx = computed(() => account.getRequest(String(route.params.ref)))
const state = computed(() => {
  switch (tx.value?.status) {
    case 'completed':
      return 'completed'
    case 'failed':
      return 'rejected'
    case 'cancelled':
      return 'cancelled'
    case 'expired':
      return 'expired'
    default:
      return 'pending'
  }
})

const receiptOpen = ref(false)

const accountNo = computed(() => formatAccountNumber(account.accountNumber))
const amountText = computed(() => formatPesoExact(tx.value?.amount ?? 0))

const view = {
  pending: {
    circle: 'bg-[#fff4db] text-[#6b4300]',
    icon: 'i-lucide-clock',
    title: 'Waiting for the cashier',
    note: 'Go to a partner cashier, show this reference and pay the amount in cash. It expires in 24 hours.'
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
  },
  expired: {
    circle: 'bg-[#e3e9f4] text-[#4a5b73]',
    icon: 'i-lucide-clock',
    title: 'Request expired',
    note: 'No cashier confirmed this request within 24 hours. Do not pay with this code. Make a new request instead.'
  }
} as const

const rows = computed(() => {
  const t = tx.value
  if (!t) return []
  if (state.value === 'completed') {
    return [
      { label: 'New Main Balance', value: formatPesoExact(t.balanceAfter ?? account.balance) },
      { label: 'Method', value: 'Partner cashier' },
      { label: 'Cashed in to', value: accountNo.value },
      { label: 'Reference', value: t.reference ?? '' }
    ]
  }
  if (state.value === 'pending') {
    return [
      { label: 'Status', value: 'Pending' },
      { label: 'Amount to pay', value: amountText.value },
      { label: 'Cashed in to', value: accountNo.value },
      ...(t.expiresAt ? [{ label: 'Expires', value: formatDateTime(t.expiresAt) }] : []),
      { label: 'Reference', value: t.reference ?? '' }
    ]
  }
  return [
    state.value === 'rejected'
      ? { label: 'Status', value: 'Rejected', tone: 'danger' as const }
      : { label: 'Status', value: state.value === 'expired' ? 'Expired' : 'Cancelled' },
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
    { label: 'Cashed in to', value: accountNo.value },
    { label: 'New Main Balance', value: formatPesoExact(t.balanceAfter ?? account.balance) },
    { label: 'Requested', value: formatDateTime(t.at) },
    { label: 'Reference', value: t.reference ?? '' }
  ]
})

const showAmount = computed(() => state.value === 'completed' || state.value === 'pending')
const showStep = computed(() => state.value === 'completed' || state.value === 'pending')

const message = ref('')
// The cashier confirms on their side; ask the server for the slip's latest status
async function checkStatus() {
  if (busy.value) return
  busy.value = true
  await account.refresh()
  busy.value = false
}
async function cancel() {
  if (busy.value) return
  busy.value = true
  const result = await account.cancelCashIn(String(route.params.ref))
  busy.value = false
  message.value = result.ok ? '' : result.message
}

const primaryCls
  = 'flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99]'
const linkCls
  = 'mt-5 block w-full text-center text-[12px] font-semibold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700'
</script>

<template>
  <div
    v-if="tx"
    class="flex flex-1 flex-col"
  >
    <div class="pt-3">
      <FeaturesScreenHeader
        title="Cash-in"
        back-to="/"
        back-label="Back to Home"
      >
        <span
          v-if="showStep"
          class="mr-2 text-[10px] font-medium text-[#123a63]"
        >Step 2 of 2</span>
      </FeaturesScreenHeader>
    </div>

    <div
      class="mt-5 grid size-23 place-items-center self-center rounded-full"
      :class="view[state].circle"
    >
      <UIcon
        :name="view[state].icon"
        class="size-11"
        aria-hidden="true"
      />
    </div>

    <div
      role="status"
      class="text-center"
    >
      <h1
        class="font-bold text-[#0a0a0a]"
        :class="showAmount ? 'mt-5 text-[20px]' : 'mt-4.5 text-[18px]'"
      >
        {{ view[state].title }}
      </h1>
      <p
        v-if="showAmount"
        class="mt-1 text-[35px] font-bold leading-13 text-black"
      >
        {{ amountText }}
      </p>
      <p
        class="text-[#123a63]"
        :class="showAmount ? 'mt-0.75 px-10 text-[10px] font-light' : 'mt-2 px-9 text-[11px]'"
      >
        {{ view[state].note }}
      </p>
    </div>

    <UiSummaryCard
      :rows="rows"
      :large="!showAmount"
      :class="showAmount ? 'mt-5.75' : 'mt-6'"
    />

    <button
      v-if="state === 'pending'"
      type="button"
      class="mx-auto mt-4 flex h-8 items-center gap-1.5 rounded-full bg-[#dde7f2] px-3.5 text-[11px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60"
      :disabled="busy"
      :aria-busy="busy"
      @click="checkStatus"
    >
      <UIcon
        name="i-lucide-clock"
        class="size-3.5"
        aria-hidden="true"
      />
      Check status
    </button>
    <p
      v-if="message"
      role="alert"
      class="mx-7.5 mt-2 text-center text-[10px] font-medium text-[#b3261e]"
    >
      {{ message }}
    </p>

    <div class="mt-auto px-14.75 pb-4.5 pt-8 lg:mt-8">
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
          class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,rgba(11,21,59,0.5)_0%,rgba(21,58,110,0.5)_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          :disabled="busy"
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
          :to="{ path: '/support', query: { ref: String(route.params.ref), topic: 'cash-in', back: `/cash-in/${encodeURIComponent(String(route.params.ref))}` } }"
          :class="linkCls"
        >Contact support</NuxtLink>
      </template>
    </div>

    <UiBottomSheet
      v-model:open="receiptOpen"
      label="Cash-in receipt"
    >
      <div class="pb-6">
        <div class="flex items-center justify-between pl-8 pr-3 pt-7">
          <h2 class="text-[15px] font-semibold text-brand-900">
            Cash-in receipt
          </h2>
          <button
            type="button"
            aria-label="Close"
            class="grid size-10 place-items-center rounded-full text-brand-900 focus-visible:outline-2 focus-visible:outline-brand-700"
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
          class="mt-2 bg-brand-50"
        />
      </div>
    </UiBottomSheet>
  </div>
</template>
