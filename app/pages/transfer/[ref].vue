<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { shortName, formatAccountNumber } from '~/utils/names'

definePageMeta({
  layout: 'focus',
  // Unknown transfer (for example after a refresh): start a new one
  middleware: (to) => {
    if (!useAccountStore().getTransfer(String(to.params.ref))) return navigateTo('/transfer')
  }
})

const route = useRoute()
const account = useAccountStore()
const receiptOpen = ref(false)

const tx = computed(() => account.getTransfer(String(route.params.ref)))
const toName = computed(() =>
  tx.value?.peerName ? shortName(tx.value.peerName) : `Account ${formatAccountNumber(tx.value?.peerAccount ?? '')}`)
const accountNo = computed(() => formatAccountNumber(tx.value?.peerAccount ?? ''))
const amountText = computed(() => formatPesoExact(tx.value?.amount ?? 0))
const balanceAfter = computed(() => formatPesoExact(tx.value?.balanceAfter ?? account.balance))

const rows = computed(() => [
  { label: 'To', value: toName.value },
  ...(accountNo.value ? [{ label: 'Account no.', value: accountNo.value }] : []),
  { label: 'Fee', value: 'Free' },
  { label: 'New Main Balance', value: balanceAfter.value },
  { label: 'Reference', value: tx.value?.reference ?? '' }
])

const receiptRows = computed(() => [
  { label: 'Status', value: 'Completed' },
  { label: 'To', value: toName.value },
  ...(accountNo.value ? [{ label: 'Account no.', value: accountNo.value }] : []),
  ...(tx.value?.note ? [{ label: 'Note', value: tx.value.note }] : []),
  { label: 'Amount', value: amountText.value },
  { label: 'Fee', value: 'Free' },
  { label: 'New Main Balance', value: balanceAfter.value },
  { label: 'Date', value: formatDateTime(tx.value?.at ?? '') },
  { label: 'Reference', value: tx.value?.reference ?? '' }
])

const primaryCls
  = 'flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99]'
</script>

<template>
  <div
    v-if="tx"
    class="flex flex-1 flex-col"
  >
    <div class="pt-3">
      <FeaturesScreenHeader
        title="Transfer"
        back-to="/"
        back-label="Back to Home"
      />
    </div>

    <div class="mt-5 grid size-23 place-items-center self-center rounded-full bg-[linear-gradient(135deg,#153a6e,#2f5d8c)] text-white">
      <UIcon
        name="i-lucide-check"
        class="size-11"
        aria-hidden="true"
      />
    </div>

    <div
      role="status"
      class="text-center"
    >
      <h1 class="mt-5 text-[20px] font-bold text-[#0a0a0a]">
        Transfer sent
      </h1>
      <p class="mt-1 text-[35px] font-bold leading-13 text-black">
        {{ amountText }}
      </p>
      <p class="mt-0.75 px-10 text-[10px] font-light text-[#123a63]">
        Sent to {{ toName }} right away
      </p>
    </div>

    <UiSummaryCard
      :rows="rows"
      class="mt-5.75"
    />

    <div class="mt-auto px-14.75 pb-4.5 pt-8 lg:mt-8">
      <NuxtLink
        to="/"
        :class="primaryCls"
      >Done</NuxtLink>
      <button
        type="button"
        class="mt-5 block w-full text-center text-[12px] font-semibold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        @click="receiptOpen = true"
      >
        View receipt
      </button>
    </div>

    <UiBottomSheet
      v-model:open="receiptOpen"
      label="Transfer receipt"
    >
      <div class="pb-6">
        <div class="flex items-center justify-between pl-8 pr-3 pt-7">
          <h2 class="text-[15px] font-semibold text-brand-900">
            Transfer receipt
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
