<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { useCashOutMode } from '~/composables/useCashOutMode'

definePageMeta({
  layout: 'focus',
  // Nothing chosen yet: start from the beginning
  middleware: () => {
    if (!useCashOutDraft().value.sourceId) return navigateTo('/cash-out')
  }
})

const CHIPS = [100, 500, 1000]

const account = useAccountStore()
const { draft, isBank, title, fee, viaName } = useCashOutMode()

const pocket = computed(() => account.getPocket(draft.value.sourceId))
const fromMain = computed(() => draft.value.sourceId === 'main')
const sourceName = computed(() => (fromMain.value ? 'Main Balance' : (pocket.value?.name ?? '')))
const available = computed(() => (fromMain.value ? account.balance : (pocket.value?.saved ?? 0)))

const amountText = ref(draft.value.amount ? formatAmountText(String(draft.value.amount)) : '')
const amount = computed(() => parseAmountText(amountText.value))
const total = computed(() => roundPeso(amount.value + fee.value))
const submitted = ref(false)
const amountField = ref<{ focus: () => void } | null>(null)

// Daily cap only applies to money leaving Main Balance (the fee counts too)
const cap = computed(() => (fromMain.value ? account.dailyCap : null))
const capText = computed(() => formatPesoTrim(cap.value ?? 0))
const capLeft = computed(() => account.capLeft ?? 0)
const capState = computed<'none' | 'warn' | 'blocked'>(() => {
  if (cap.value === null || amount.value === 0) return 'none'
  if (total.value > capLeft.value) return 'blocked'
  return (account.spentToday + total.value) / cap.value >= 0.8 ? 'warn' : 'none'
})
const usedPercent = computed(() =>
  cap.value ? Math.round(((account.spentToday + total.value) / cap.value) * 100) : 0
)

const error = computed(() => {
  if (amount.value === 0) return submitted.value ? 'Enter the amount you want to take out.' : ''
  if (amount.value < CASH_OUT_MIN) return `The smallest amount is ${formatPesoTrim(CASH_OUT_MIN)}.`
  if (amount.value > CASH_OUT_MAX) return `The most you can take out at once is ${formatPesoTrim(CASH_OUT_MAX)}.`
  if (total.value > available.value) {
    return fee.value > 0
      ? `You need ${formatPesoExact(total.value)} with the fee. You only have ${formatPesoExact(available.value)}.`
      : `You only have ${formatPesoExact(available.value)} available.`
  }
  return ''
})
const ready = computed(() => amount.value > 0 && !error.value && capState.value !== 'blocked')

const rows = computed(() => {
  const list = [
    { label: 'To', value: viaName.value },
    { label: 'Fee', value: fee.value > 0 ? formatPesoExact(fee.value) : 'Free' },
    {
      label: fromMain.value ? 'Total taken from main balance' : `Total taken from ${sourceName.value}`,
      value: formatPesoExact(total.value)
    }
  ]
  if (cap.value !== null) {
    const left = capState.value === 'blocked' ? capLeft.value : Math.max(0, roundPeso(capLeft.value - total.value))
    list.push({ label: 'Daily cap left today', value: `${formatPesoExact(left)} of ${capText.value}` })
  }
  return list
})

const pick = (value: number) => {
  amountText.value = formatAmountText(String(value))
}
// "All" leaves room for the fee
const allAmount = computed(() => Math.max(0, roundPeso(available.value - fee.value)))

async function onContinue() {
  submitted.value = true
  if (!ready.value) {
    amountField.value?.focus()
    return
  }
  draft.value.amount = amount.value
  draft.value.otpVerified = false // a new amount needs a new code
  draft.value.otpToken = ''
  await navigateTo('/cash-out/verify')
}

const chipCls
  = 'h-8 rounded-full bg-[#dde7f2] text-[12px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700'
</script>

<template>
  <div class="flex flex-1 flex-col">
    <div class="pt-3">
      <FeaturesScreenHeader
        :title="title"
        :back-to="isBank ? '/cash-out?via=bank' : '/cash-out'"
        back-label="Back to where the money comes from"
      >
        <span class="mr-2 text-[10px] font-medium text-[#123a63]">Step 2 of 4</span>
      </FeaturesScreenHeader>
    </div>

    <h1 class="mt-3.5 pl-10.5 text-[23px] font-bold text-[#0a0a0a]">
      How much?
    </h1>
    <p class="mt-1.25 pl-11 text-[13px] text-[#123a63]">
      From {{ sourceName }}<span
        class="mx-2.5 text-[#4a5b73]"
        aria-hidden="true"
      >·</span><span class="text-[#4a5b73]">{{ formatPesoExact(available) }} available</span>
    </p>

    <form
      class="flex flex-1 flex-col"
      novalidate
      @submit.prevent="onContinue"
    >
      <section class="mx-5.5 mt-11.75 h-46.5 rounded-[25px] bg-white pt-6.25">
        <UiCenteredAmount
          id="cashout-amount"
          ref="amountField"
          v-model="amountText"
          label="Amount"
          :invalid="!!error"
          describedby="cashout-error"
        />
        <div
          class="mt-3 grid grid-cols-4 gap-2.5 px-3.5"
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
            @click="pick(allAmount)"
          >
            All
          </button>
        </div>
        <p
          id="cashout-error"
          role="alert"
          class="mt-1.75 px-5.5 text-center text-[10px] font-medium text-[#b3261e]"
        >
          {{ error }}
        </p>
      </section>

      <UiSummaryCard
        :rows="rows"
        :row-height="46"
        class="mt-5.5"
      />

      <div
        v-if="capState === 'warn'"
        role="status"
        class="mx-5.25 mt-11 flex items-center gap-3 rounded-[20px] bg-[#fff4db] py-3 pl-7 pr-4 text-[#6b4300]"
      >
        <UIcon
          name="i-lucide-triangle-alert"
          class="size-4 shrink-0"
          aria-hidden="true"
        />
        <div>
          <p class="text-[11px] font-bold">
            Almost at your daily cap.
          </p>
          <p class="text-[10px]">
            After this you will have used {{ usedPercent }}% of today’s <strong>{{ capText }}</strong> cap.
          </p>
        </div>
      </div>
      <div
        v-else-if="capState === 'blocked'"
        role="alert"
        class="mx-5.25 mt-11 rounded-[20px] bg-[#fdecea] px-5 py-3.5 text-[#7a1a12]"
      >
        <p class="text-[11px] font-bold">
          Daily cap reached.
        </p>
        <p class="mt-0.5 text-[10px]">
          This is over your {{ capText }} daily cap, so it cannot go through. You can spend
          <strong>{{ formatPesoExact(capLeft) }}</strong> more today. The cap resets at 12:00 AM.
        </p>
        <NuxtLink
          to="/settings#cap"
          class="mt-2 inline-block text-[10px] font-bold underline"
        >Change my cap</NuxtLink>
      </div>

      <div class="mt-auto px-14.5 pb-4.25 pt-8 lg:mt-8">
        <button
          type="submit"
          :aria-disabled="!ready"
          class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99]"
        >
          Review
        </button>
      </div>
    </form>
  </div>
</template>
