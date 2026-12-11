<script setup lang="ts">
import { findBank } from '~/mocks/banks'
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

const tx = computed(() => account.getCashOut(String(route.params.ref)))
const bank = computed(() => (tx.value?.bankId ? findBank(tx.value.bankId) : undefined))
const isBank = computed(() => !!bank.value)
const who = computed(() => (isBank.value ? 'bank' : 'cashier'))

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
  const diff = start + 24 * 60 * 60 * 1000 - (now.value ?? start)
  if (diff <= 0) return 'Expired'
  const minutes = Math.floor(diff / 60_000)
  return `Expires in ${Math.floor(minutes / 60)} h ${minutes % 60} min`
})

const circles = {
  pending: { circle: 'bg-[#fff4db] text-[#6b4300]', icon: 'i-lucide-clock' },
  completed: { circle: 'bg-[linear-gradient(135deg,#153a6e,#2f5d8c)] text-white', icon: 'i-lucide-check' },
  rejected: { circle: 'bg-[#ffe5e2] text-[#7a1a12]', icon: 'i-lucide-triangle-alert' },
  cancelled: { circle: 'bg-[#e3e9f4] text-[#4a5b73]', icon: 'i-lucide-x' }
} as const

const copy = computed(() => {
  const bankName = bank.value?.name ?? 'the bank'
  return {
    pending: {
      title: isBank.value ? 'Bank transfer requested' : 'Cash-out requested',
      note: isBank.value
        ? `Your transfer to ${bankName} is being processed. Your balance changes after the bank confirms it.`
        : 'Show this code to a partner cashier. Your balance changes after they confirm it.'
    },
    completed: {
      title: isBank.value ? 'Bank transfer complete' : 'Cash-out complete',
      note: `The ${who.value} confirmed it. Your balance was updated.`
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
    }
  }[state.value]
})

const rows = computed(() => {
  const t = tx.value
  if (!t) return []
  const reference = t.reference ?? ''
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
      : { label: 'Status', value: 'Cancelled' },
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
    { label: 'Via', value: bank.value?.name ?? 'Partner cashier' },
    { label: 'Requested', value: formatDateTime(t.at) },
    { label: 'Reference', value: t.reference ?? '' }
  ]
})

function resolve(outcome: 'confirm' | 'reject') {
  const result = account.resolveCashOut(String(route.params.ref), outcome)
  message.value = result.ok ? '' : result.message
}
function cancel() {
  const result = account.cancelCashOut(String(route.params.ref))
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
        :title="isBank ? 'Bank Transfer' : 'Cash-out'"
        back-to="/"
        back-label="Back to Home"
      >
        <span
          v-if="state === 'pending' || state === 'completed'"
          class="mr-[8px] text-[10px] font-medium text-[#123a63]"
        >
          Step 3 of 3
        </span>
      </FeaturesScreenHeader>
    </div>

    <div
      class="mt-[19px] grid size-[84px] place-items-center self-center rounded-full"
      :class="circles[state].circle"
    >
      <UIcon
        :name="circles[state].icon"
        class="size-[40px]"
        aria-hidden="true"
      />
    </div>

    <div
      role="status"
      class="text-center"
    >
      <h1 class="mt-[8px] text-[18px] font-bold text-[#0a0a0a]">
        {{ copy.title }}
      </h1>
      <p class="text-[25px] font-bold leading-[37px] text-[#0a0a0a]">
        {{ amountText }}
      </p>
      <p class="mx-auto mt-[11px] max-w-[310px] px-4 text-[11px] text-[#123a63]">
        {{ copy.note }}
      </p>
    </div>

    <!-- The code to show the cashier (or the reference for the bank) -->
    <section
      v-if="state === 'pending'"
      aria-label="Reference code"
      class="mx-[20px] mt-[23px] h-[115px] rounded-[25px] bg-[linear-gradient(135deg,#0b1f3b_0%,#2f5d8c_100%)] pt-[18px] text-center text-white"
    >
      <p class="text-[12px] text-[#c9d6e5]">
        Reference no.
      </p>
      <p
        class="mt-[3px] text-[30px] font-bold leading-[36px]"
        style="font-family: Inter, sans-serif"
      >
        {{ code }}
      </p>
      <p class="mt-[2px] text-[12px] text-[#c9d6e5]">
        {{ isBank ? `Sent to ${bank?.name}` : expiresIn }}
      </p>
    </section>

    <UiSummaryCard
      :rows="rows"
      :large="state === 'rejected' || state === 'cancelled'"
      :md="state === 'pending' || state === 'completed'"
      :row-height="state === 'pending' || state === 'completed' ? 47 : undefined"
      :class="state === 'pending' ? 'mt-[22px]' : 'mt-[24px]'"
    />

    <!-- Demo: there is no backend, so you act as the cashier or the bank -->
    <section
      v-if="state === 'pending'"
      aria-label="Demo controls"
      class="mx-[22px] mt-[20px] rounded-[25px] border border-dashed border-[#123a63]/30 p-[16px]"
    >
      <p class="text-[10px] font-semibold text-[#123a63]">
        Demo only: act as the {{ isBank ? 'bank' : 'partner cashier' }}
      </p>
      <div class="mt-[10px] grid grid-cols-2 gap-[10px]">
        <button
          type="button"
          class="h-[34px] rounded-[10px] bg-[#e3f1ea] text-[11px] font-bold text-[#0f5132] focus-visible:outline-2 focus-visible:outline-[#153a6e]"
          @click="resolve('confirm')"
        >
          {{ isBank ? 'Bank confirms' : 'Cashier confirms' }}
        </button>
        <button
          type="button"
          class="h-[34px] rounded-[10px] bg-[#fdecea] text-[11px] font-bold text-[#7a1a12] focus-visible:outline-2 focus-visible:outline-[#153a6e]"
          @click="resolve('reject')"
        >
          {{ isBank ? 'Bank rejects' : 'Cashier rejects' }}
        </button>
      </div>
      <button
        type="button"
        class="mt-[10px] text-[10px] font-medium text-[#123a63] underline focus-visible:outline-2 focus-visible:outline-[#153a6e]"
        @click="cancel"
      >
        Cancel this request
      </button>
      <p
        v-if="message"
        role="alert"
        class="mt-2 text-[9px] font-medium text-[#b3261e]"
      >
        {{ message }}
      </p>
    </section>

    <div class="mt-auto px-[59px] pb-[18px] pt-8 lg:mt-8">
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
          :to="{ path: '/support', query: { ref: String(route.params.ref) } }"
          :class="linkCls"
        >Contact support</NuxtLink>
      </template>
    </div>

    <UiBottomSheet
      v-model:open="receiptOpen"
      :label="isBank ? 'Bank transfer receipt' : 'Cash-out receipt'"
    >
      <div class="pb-[24px]">
        <div class="flex items-center justify-between pl-[32px] pr-[12px] pt-[28px]">
          <h2 class="text-[15px] font-semibold text-[#0b153b]">
            {{ isBank ? 'Bank transfer receipt' : 'Cash-out receipt' }}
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
