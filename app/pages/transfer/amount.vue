<script setup lang="ts">
import { findMockUserByMobile } from '~/mocks/users'
import { shortName } from '~/utils/names'
import { useAccountStore } from '~/stores/account'
import { useTransferDraft } from '~/composables/useTransferDraft'
import { useCapCheck } from '~/composables/useCapCheck'
import { TRANSFER_MIN, TRANSFER_MAX } from '~/utils/limits'

definePageMeta({
  layout: 'focus',
  // Nobody chosen yet: start from the beginning
  middleware: () => {
    if (!useTransferDraft().value.toMobile) return navigateTo('/transfer')
  }
})

const CHIPS = [100, 500, 1000]

const account = useAccountStore()
const draft = useTransferDraft()

const recipient = computed(() => findMockUserByMobile(draft.value.toMobile))
const recipientName = computed(() => shortName(recipient.value?.name ?? ''))

const amountText = ref(draft.value.amount ? formatAmountText(String(draft.value.amount)) : '')
const amount = computed(() => parseAmountText(amountText.value))
const submitted = ref(false)
const amountField = ref<{ focus: () => void } | null>(null)

const capCheck = useCapCheck(() => amount.value)

const error = computed(() => {
  if (amount.value === 0) return submitted.value ? 'Enter the amount you want to send.' : ''
  if (amount.value < TRANSFER_MIN) return `The smallest transfer is ${formatPesoTrim(TRANSFER_MIN)}.`
  if (amount.value > TRANSFER_MAX) return `The most you can send at once is ${formatPesoTrim(TRANSFER_MAX)}.`
  if (amount.value > account.balance) return `You only have ${formatPesoExact(account.balance)} available.`
  return ''
})
const ready = computed(() => amount.value > 0 && !error.value && capCheck.state.value !== 'blocked')

const rows = computed(() => {
  const list = [
    { label: 'To', value: recipientName.value },
    { label: 'Fee', value: 'Free' },
    { label: 'Total taken from main balance', value: formatPesoExact(amount.value) }
  ]
  if (capCheck.cap.value !== null) {
    const left = capCheck.state.value === 'blocked' ? capCheck.capLeft.value : capCheck.leftAfter.value
    list.push({ label: 'Daily cap left today', value: `${formatPesoExact(left)} of ${capCheck.capText.value}` })
  }
  return list
})

const pick = (value: number) => {
  amountText.value = formatAmountText(String(value))
}

async function onContinue() {
  submitted.value = true
  if (!ready.value) {
    amountField.value?.focus()
    return
  }
  draft.value.amount = amount.value
  await navigateTo('/transfer/confirm')
}

const chipCls
  = 'h-[32px] rounded-full bg-[#dde7f2] text-[12px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]'
</script>

<template>
  <div class="flex flex-1 flex-col">
    <div class="pt-[12px]">
      <FeaturesScreenHeader
        title="Transfer"
        back-to="/transfer"
        back-label="Back to who you are sending to"
      >
        <span class="mr-[8px] text-[10px] font-medium text-[#123a63]">Step 2 of 3</span>
      </FeaturesScreenHeader>
    </div>

    <h1 class="mt-[14px] pl-[42px] text-[23px] font-bold text-[#0a0a0a]">
      How much?
    </h1>
    <p class="mt-[5px] pl-[44px] text-[13px] text-[#123a63]">
      To {{ recipientName }}<span
        class="mx-[10px] text-[#4a5b73]"
        aria-hidden="true"
      >·</span><span class="text-[#4a5b73]">{{ formatPesoExact(account.balance) }} available</span>
    </p>

    <form
      class="flex flex-1 flex-col"
      novalidate
      @submit.prevent="onContinue"
    >
      <section class="mx-[22px] mt-[47px] h-[186px] rounded-[25px] bg-white pt-[25px]">
        <UiCenteredAmount
          id="transfer-amount"
          ref="amountField"
          v-model="amountText"
          label="Amount"
          :invalid="!!error"
          describedby="transfer-amount-error"
        />
        <div
          class="mt-[12px] grid grid-cols-4 gap-[10px] px-[14px]"
          role="group"
          aria-label="Quick amounts"
        >
          <button
            v-for="chip in CHIPS"
            :key="chip"
            type="button"
            :class="chipCls"
            @click="pick(chip)"
          >
            {{ formatPesoTrim(chip) }}
          </button>
          <button
            type="button"
            :class="chipCls"
            @click="pick(account.balance)"
          >
            All
          </button>
        </div>
        <p
          id="transfer-amount-error"
          role="alert"
          class="mt-[7px] px-[22px] text-center text-[9px] font-medium text-[#b3261e]"
        >
          {{ error }}
        </p>
      </section>

      <UiSummaryCard
        :rows="rows"
        :row-height="46"
        class="mt-[22px]"
      />

      <FeaturesCapBanner
        :state="capCheck.state.value"
        :used-percent="capCheck.usedPercent.value"
        :cap-text="capCheck.capText.value"
        :cap-left-text="formatPesoExact(capCheck.capLeft.value)"
      />

      <div class="mt-auto px-[58px] pb-[17px] pt-8 lg:mt-8">
        <button
          type="submit"
          :aria-disabled="!ready"
          class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99]"
        >
          Review
        </button>
      </div>
    </form>
  </div>
</template>
