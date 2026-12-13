<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

definePageMeta({ layout: 'focus' })

const CHIPS = [100, 200, 500, 1000]

const account = useAccountStore()
const busy = ref(false) // a request is on its way: block a second tap

const amountText = ref('')
const submitted = ref(false)
const formError = ref('')
const amountInput = ref<HTMLInputElement | null>(null)

const amount = computed(() => parseAmountText(amountText.value))
const rangeError = computed(() =>
  amount.value > 0 && (amount.value < CASH_IN_MIN || amount.value > CASH_IN_MAX)
    ? `Enter an amount from ${formatPesoTrim(CASH_IN_MIN)} to ${formatPesoTrim(CASH_IN_MAX)}.`
    : ''
)
const error = computed(() => {
  if (rangeError.value) return rangeError.value
  if (submitted.value && amount.value === 0) return 'Enter the amount you want to add.'
  return formError.value
})
const ready = computed(() => amount.value >= CASH_IN_MIN && !rangeError.value)

function onAmountInput(e: Event) {
  const el = e.target as HTMLInputElement
  amountText.value = formatAmountText(el.value)
  el.value = amountText.value
  formError.value = ''
}

function pick(value: number) {
  amountText.value = formatAmountText(String(value))
  formError.value = ''
}

async function onSubmit() {
  if (busy.value) return
  submitted.value = true
  if (!ready.value) {
    amountInput.value?.focus()
    return
  }
  busy.value = true
  const result = await account.requestCashIn(amount.value)
  busy.value = false
  if (!result.ok) {
    formError.value = result.message
    return
  }
  await navigateTo(`/cash-in/${result.reference}`)
}
</script>

<template>
  <div class="flex flex-1 flex-col">
    <div class="pt-3">
      <FeaturesScreenHeader
        title="Cash-in"
        back-to="/"
        back-label="Back to Home"
      >
        <span class="mr-2 text-[10px] font-medium text-[#123a63]">Step 1 of 2</span>
      </FeaturesScreenHeader>
    </div>

    <h1 class="mt-2.5 pl-10.5 pr-12.25 text-[23px] font-bold text-[#0a0a0a]">
      How much do you want to add?
    </h1>
    <p class="mt-px pl-11 text-[13px] text-[#123a63]">
      Pay cash at a partner cashier. It is free.
    </p>

    <form
      class="flex flex-1 flex-col"
      novalidate
      @submit.prevent="onSubmit"
    >
      <!-- Amount -->
      <section class="mx-5.5 mt-5 h-46.5 rounded-[25px] bg-white pt-6.25">
        <label
          for="cashin-amount"
          class="block text-center text-[13px] font-light text-[#123a63]"
        >
          Amount to cash in<span class="sr-only"> in pesos</span>
        </label>
        <div class="mt-2.75 flex items-baseline justify-center text-[30px] font-bold leading-11.25 text-[#123a63]">
          <span aria-hidden="true">₱</span>
          <input
            id="cashin-amount"
            ref="amountInput"
            :value="amountText"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            maxlength="14"
            placeholder="0"
            :style="{ width: `${Math.max(amountText.length, 1) + 0.6}ch` }"
            class="min-w-[1ch] bg-transparent text-left outline-none placeholder:text-[#123a63]/30"
            :aria-invalid="!!error"
            aria-describedby="cashin-error"
            @input="onAmountInput"
          >
        </div>
        <div
          class="mt-3 grid grid-cols-4 gap-2.5 px-3.5"
          role="group"
          aria-label="Quick amounts"
        >
          <button
            v-for="chip in CHIPS"
            :key="chip"
            type="button"
            :aria-pressed="amount === chip"
            class="h-8 rounded-full bg-[#dde7f2] text-[12px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 aria-pressed:ring-2 aria-pressed:ring-[#123a63]"
            @click="pick(chip)"
          >
            {{ formatPesoTrim(chip) }}
          </button>
        </div>
        <p
          id="cashin-error"
          role="alert"
          class="mt-1.75 px-5.5 text-center text-[10px] font-medium text-[#b3261e]"
        >
          {{ error }}
        </p>
      </section>

      <!-- Account -->
      <section class="mx-5.5 mt-5 h-27.75 rounded-[25px] bg-white px-5.5 pt-4.75">
        <p class="text-[10px] font-light text-[#123a63]">
          Cash in to this account
        </p>
        <p class="mt-1 border-b border-[#123a63]/15 pb-1 text-[16px] font-bold text-[#0a0a0a]">
          {{ formatAccountNumber(account.accountNumber) }}
        </p>
        <p class="mt-2 text-[10px] font-light text-[#123a63]">
          Your Pocketly account. You get a reference code to show the cashier.
        </p>
      </section>

      <!-- Fee -->
      <dl class="mx-5.5 mt-4.75 rounded-[25px] bg-white px-6.5">
        <div class="flex h-10.75 items-end justify-between border-b border-[#e5e9ef] pb-1.75">
          <dt class="text-[10px] text-[#123a63]">
            Fee
          </dt>
          <dd class="text-[12px] font-bold text-[#123a63]">
            ₱0.00
          </dd>
        </div>
        <div class="flex h-10.75 items-start justify-between pt-2.5">
          <dt class="text-[10px] text-[#123a63]">
            You will receive
          </dt>
          <dd class="text-[12px] font-bold text-[#123a63]">
            {{ formatPesoExact(amount) }}
          </dd>
        </div>
      </dl>

      <div class="mt-auto grid grid-cols-2 gap-5 px-5.5 pb-5.5 pt-8 lg:mt-8">
        <button
          type="submit"
          :disabled="busy"
          :aria-busy="busy"
          :aria-disabled="!ready"
          class="h-11.5 rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99]"
        >
          Send
        </button>
        <NuxtLink
          to="/"
          class="flex h-11.5 items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,rgba(11,21,59,0.5)_0%,rgba(21,58,110,0.5)_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        >
          Cancel
        </NuxtLink>
      </div>
    </form>
  </div>
</template>
