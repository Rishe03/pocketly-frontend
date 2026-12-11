<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { shortName, formatMobileFull } from '~/utils/names'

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
const toName = computed(() => shortName(tx.value?.peerName ?? ''))
const amountText = computed(() => formatPesoExact(tx.value?.amount ?? 0))
const balanceAfter = computed(() => formatPesoExact(tx.value?.balanceAfter ?? account.balance))

const rows = computed(() => [
  { label: 'To', value: toName.value },
  { label: 'Number', value: formatMobileFull(tx.value?.peerMobile ?? '') },
  { label: 'Fee', value: 'Free' },
  { label: 'New Main Balance', value: balanceAfter.value },
  { label: 'Reference', value: tx.value?.reference ?? '' }
])

const receiptRows = computed(() => [
  { label: 'Status', value: 'Completed' },
  { label: 'To', value: toName.value },
  { label: 'Number', value: formatMobileFull(tx.value?.peerMobile ?? '') },
  { label: 'Amount', value: amountText.value },
  { label: 'Fee', value: 'Free' },
  { label: 'New Main Balance', value: balanceAfter.value },
  { label: 'Date', value: formatDateTime(tx.value?.at ?? '') },
  { label: 'Reference', value: tx.value?.reference ?? '' }
])

const primaryCls
  = 'flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99]'
</script>

<template>
  <div
    v-if="tx"
    class="flex flex-1 flex-col"
  >
    <div class="pt-[12px]">
      <FeaturesScreenHeader
        title="Transfer"
        back-to="/"
        back-label="Back to Home"
      />
    </div>

    <div class="mt-[20px] grid size-[92px] place-items-center self-center rounded-full bg-[linear-gradient(135deg,#153a6e,#2f5d8c)] text-white">
      <UIcon
        name="i-lucide-check"
        class="size-[44px]"
        aria-hidden="true"
      />
    </div>

    <div
      role="status"
      class="text-center"
    >
      <h1 class="mt-[20px] text-[20px] font-bold text-[#0a0a0a]">
        Transfer sent
      </h1>
      <p class="mt-[4px] text-[35px] font-bold leading-[52px] text-black">
        {{ amountText }}
      </p>
      <p class="mt-[3px] px-[40px] text-[10px] font-light text-[#123a63]">
        Sent to {{ toName }} right away
      </p>
    </div>

    <UiSummaryCard
      :rows="rows"
      class="mt-[23px]"
    />

    <div class="mt-auto px-[59px] pb-[18px] pt-8 lg:mt-8">
      <NuxtLink
        to="/"
        :class="primaryCls"
      >Done</NuxtLink>
      <button
        type="button"
        class="mt-[20px] block w-full text-center text-[12px] font-semibold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
        @click="receiptOpen = true"
      >
        View receipt
      </button>
    </div>

    <UiBottomSheet
      v-model:open="receiptOpen"
      label="Transfer receipt"
    >
      <div class="pb-[24px]">
        <div class="flex items-center justify-between pl-[32px] pr-[12px] pt-[28px]">
          <h2 class="text-[15px] font-semibold text-[#0b153b]">
            Transfer receipt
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
