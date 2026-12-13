<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

definePageMeta({
  layout: 'focus',
  // Unknown request (for example after a refresh): start a new one
  middleware: (to) => {
    if (!useAccountStore().getCashOut(String(to.params.ref))) return navigateTo('/cash-out')
  }
})

const route = useRoute()
const account = useAccountStore()
const busy = ref(false) // a request is on its way: block a second tap

const tx = computed(() => account.getCashOut(String(route.params.ref)))
const bank = computed(() => (tx.value?.bankId ? account.findBank(tx.value.bankId) : undefined))
const isBank = computed(() => tx.value?.icon === 'bank')
const who = computed(() => (isBank.value ? 'bank' : 'cashier'))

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
const message = ref('')

const fromMain = computed(() => tx.value?.sourceId === 'main')
const sourceName = computed(() =>
  fromMain.value ? 'Main Balance' : (account.getPocket(tx.value?.sourceId ?? '')?.name ?? 'Pocket')
)
const fee = computed(() => tx.value?.fee ?? 0)
const feeText = computed(() => (fee.value > 0 ? formatPesoExact(fee.value) : 'Free'))
const total = computed(() => roundPeso((tx.value?.amount ?? 0) + fee.value))
const amountText = computed(() => formatPesoExact(tx.value?.amount ?? 0))
const code = computed(() => (tx.value?.reference ?? '').replace(/-/g, ' '))

// What the balance will be (or became) once the cashier or bank confirms
const afterValue = computed(() => {
  const t = tx.value
  if (!t) return ''
  if (t.status === 'completed' && t.balanceAfter !== undefined) return formatPesoExact(t.balanceAfter)
  const current = fromMain.value ? account.balance : (account.getPocket(t.sourceId ?? '')?.saved ?? 0)
  return formatPesoExact(Math.max(0, roundPeso(current - total.value)))
})

// Requests expire 24 hours after they are made
const now = ref<number | null>(null)
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  now.value = Date.now()
  timer = setInterval(() => {
    now.value = Date.now()
  }, 30_000)
})
onBeforeUnmount(() => clearInterval(timer))
const expiresIn = computed(() => {
  const t = tx.value
  if (!t) return ''
  const start = new Date(`${t.at}:00`).getTime()
  const end = t.expiresAt ? new Date(`${t.expiresAt}:00`).getTime() : start + 24 * 60 * 60 * 1000
  const diff = end - (now.value ?? start)
  if (diff <= 0) return 'Expired'
  const minutes = Math.floor(diff / 60_000)
  return `Expires in ${Math.floor(minutes / 60)} h ${minutes % 60} min`
})

const circles = {
  pending: { circle: 'bg-[#fff4db] text-[#6b4300]', icon: 'i-lucide-clock' },
  completed: { circle: 'bg-[linear-gradient(135deg,#153a6e,#2f5d8c)] text-white', icon: 'i-lucide-check' },
  rejected: { circle: 'bg-[#ffe5e2] text-[#7a1a12]', icon: 'i-lucide-triangle-alert' },
  cancelled: { circle: 'bg-[#e3e9f4] text-[#4a5b73]', icon: 'i-lucide-x' },
  expired: { circle: 'bg-[#e3e9f4] text-[#4a5b73]', icon: 'i-lucide-clock' }
} as const

const copy = computed(() => {
  const bankName = bank.value?.name ?? tx.value?.detail ?? 'the bank'
  return {
    pending: {
      title: isBank.value ? 'Bank transfer requested' : 'Cash-out requested',
      note: isBank.value
        ? `Your transfer to ${bankName} is being processed. Your balance changes after the bank confirms it.`
        : 'Show this code to a partner cashier. Your balance changes after they confirm it.'
    },
    completed: {
      title: isBank.value ? 'Bank transfer sent' : 'Cash-out complete',
      note: isBank.value
        ? `Sent to ${tx.value?.peerName ?? 'the account holder'} at ${bankName}. Your balance was updated.`
        : 'The cashier confirmed it. Your balance was updated.'
    },
    rejected: {
      title: isBank.value ? 'Bank rejected it' : 'Cashier rejected it',
      note: `The ${who.value} could not process this ${isBank.value ? 'transfer' : 'request'}. No money left your account.`
    },
    cancelled: {
      title: 'Request cancelled',
      note: isBank.value
        ? 'You cancelled this bank transfer request.'
        : 'You cancelled this cash-out request. Do not use this code at a cashier.'
    },
    expired: {
      title: 'Request expired',
      note: 'No cashier used this code within 24 hours, so no money left your account. Make a new request instead.'
    }
  }[state.value]
})

const rows = computed(() => {
  const t = tx.value
  if (!t) return []
  const reference = t.reference ?? ''
  if (isBank.value) {
    return [
      { label: 'Status', value: state.value === 'completed' ? 'Completed' : 'Pending' },
      ...(t.peerName ? [{ label: 'Recipient', value: t.peerName }] : []),
      ...(t.peerAccount ? [{ label: 'Account no.', value: t.peerAccount }] : []),
      { label: 'Fee', value: feeText.value },
      { label: 'Reference', value: reference }
    ]
  }
  if (state.value === 'pending' || state.value === 'completed') {
    return [
      { label: 'Status', value: state.value === 'pending' ? 'Pending' : 'Completed' },
      { label: `${sourceName.value} after ${who.value} confirms`, value: afterValue.value },
      { label: 'Fee', value: feeText.value },
      { label: 'Reference', value: reference }
    ]
  }
  return [
    state.value === 'rejected'
      ? { label: 'Status', value: 'Rejected', tone: 'danger' as const }
      : { label: 'Status', value: state.value === 'expired' ? 'Expired' : 'Cancelled' },
    { label: 'Fee', value: feeText.value },
    { label: 'Reference', value: reference },
    { label: 'Money taken', value: '₱0.00' }
  ]
})

const receiptRows = computed(() => {
  const t = tx.value
  if (!t) return []
  return [
    { label: 'Status', value: state.value === 'completed' ? 'Completed' : 'Pending' },
    { label: 'Amount', value: amountText.value },
    { label: 'Fee', value: feeText.value },
    { label: 'Total', value: formatPesoExact(total.value) },
    { label: 'From', value: sourceName.value },
    { label: 'Via', value: bank.value?.name ?? (isBank.value ? 'Partner bank' : 'Partner cashier') },
    ...(t.peerName ? [{ label: 'Recipient', value: t.peerName }] : []),
    ...(t.peerAccount ? [{ label: 'Account no.', value: t.peerAccount }] : []),
    { label: 'Requested', value: formatDateTime(t.at) },
    { label: 'Reference', value: t.reference ?? '' }
  ]
})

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
  const result = await account.cancelCashOut(String(route.params.ref))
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
        :title="isBank ? 'Bank Transfer' : 'Cash-out'"
        back-to="/"
        back-label="Back to Home"
      >
        <span
          v-if="state === 'pending' || state === 'completed'"
          class="mr-2 text-[10px] font-medium text-[#123a63]"
        >
          Step 3 of 3
        </span>
      </FeaturesScreenHeader>
    </div>

    <div
      class="mt-4.75 grid size-21 place-items-center self-center rounded-full"
      :class="circles[state].circle"
    >
      <UIcon
        :name="circles[state].icon"
        class="size-10"
        aria-hidden="true"
      />
    </div>

    <div
      role="status"
      class="text-center"
    >
      <h1 class="mt-2 text-[18px] font-bold text-[#0a0a0a]">
        {{ copy.title }}
      </h1>
      <p class="text-[25px] font-bold leading-9.25 text-[#0a0a0a]">
        {{ amountText }}
      </p>
      <p class="mx-auto mt-2.75 max-w-77.5 px-4 text-[11px] text-[#123a63]">
        {{ copy.note }}
      </p>
    </div>

    <!-- The code to show the cashier (or the reference for the bank) -->
    <section
      v-if="state === 'pending'"
      aria-label="Reference code"
      class="mx-5 mt-5.75 h-28.75 rounded-[25px] bg-[linear-gradient(135deg,#0b1f3b_0%,#2f5d8c_100%)] pt-4.5 text-center text-white"
    >
      <p class="text-[12px] text-[#c9d6e5]">
        Reference no.
      </p>
      <p
        class="mt-0.75 text-[30px] font-bold leading-9"
        style="font-family: Inter, sans-serif"
      >
        {{ code }}
      </p>
      <p class="mt-0.5 text-[12px] text-[#c9d6e5]">
        {{ isBank ? `Sent to ${bank?.name ?? tx.detail}` : expiresIn }}
      </p>
    </section>

    <UiSummaryCard
      :rows="rows"
      :large="state === 'rejected' || state === 'cancelled'"
      :md="state === 'pending' || state === 'completed'"
      :row-height="state === 'pending' || state === 'completed' ? 47 : undefined"
      :class="state === 'pending' ? 'mt-5.5' : 'mt-6'"
    />

    <div
      v-if="state === 'pending' && !isBank"
      class="mx-5.5 mt-4 flex items-center justify-center gap-2.5"
    >
      <button
        type="button"
        class="flex h-8 items-center gap-1.5 rounded-full bg-[#dde7f2] px-3.5 text-[11px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60"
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
      <button
        type="button"
        class="h-8 rounded-full px-3.5 text-[11px] font-bold text-[#7a1a12] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60"
        :disabled="busy"
        @click="cancel"
      >
        Cancel request
      </button>
    </div>
    <p
      v-if="message"
      role="alert"
      class="mx-7.5 mt-2 text-center text-[10px] font-medium text-[#b3261e]"
    >
      {{ message }}
    </p>

    <div class="mt-auto px-14.75 pb-4.5 pt-8 lg:mt-8">
      <template v-if="state === 'pending' || state === 'completed'">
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
      <template v-else>
        <NuxtLink
          :to="isBank ? '/bank-transfer' : '/cash-out'"
          :class="primaryCls"
        >Make a new request</NuxtLink>
        <NuxtLink
          :to="{ path: '/support', query: { ref: String(route.params.ref), topic: 'cash-out', back: `/cash-out/${encodeURIComponent(String(route.params.ref))}` } }"
          :class="linkCls"
        >Contact support</NuxtLink>
      </template>
    </div>

    <UiBottomSheet
      v-model:open="receiptOpen"
      :label="isBank ? 'Bank transfer receipt' : 'Cash-out receipt'"
    >
      <div class="pb-6">
        <div class="flex items-center justify-between pl-8 pr-3 pt-7">
          <h2 class="text-[15px] font-semibold text-brand-900">
            {{ isBank ? 'Bank transfer receipt' : 'Cash-out receipt' }}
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
