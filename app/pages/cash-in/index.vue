<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { useAuthStore } from '~/stores/auth'

definePageMeta({ layout: 'focus' })

const CHIPS = [100, 200, 500, 1000]

const auth = useAuthStore()
const account = useAccountStore()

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
  submitted.value = true
  if (!ready.value) {
    amountInput.value?.focus()
    return
  }
  const result = account.requestCashIn(amount.value)
  if (!result.ok) {
    formError.value = result.message
    return
  }
  await navigateTo(`/cash-in/${result.reference}`)
}
</script>

<template>
  <div class="flex flex-1 flex-col">
    <div class="pt-[12px]">
      <FeaturesScreenHeader
        title="Cash-in"
        back-to="/"
        back-label="Back to Home"
      >
        <span class="mr-[8px] text-[10px] font-medium text-[#123a63]">Step 1 of 2</span>
      </FeaturesScreenHeader>
    </div>

    <h1 class="mt-[10px] pl-[42px] pr-[49px] text-[23px] font-bold text-[#0a0a0a]">
      How much do you want to add?
    </h1>
    <p class="mt-px pl-[44px] text-[13px] text-[#123a63]">
      Pay cash at a partner cashier. It is free.
    </p>

    <form
      class="flex flex-1 flex-col"
      novalidate
      @submit.prevent="onSubmit"
    >
      <!-- Amount -->
      <section class="mx-[22px] mt-[20px] h-[186px] rounded-[25px] bg-white pt-[25px]">
        <label
          for="cashin-amount"
          class="block text-center text-[13px] font-light text-[#123a63]"
        >
          Amount to cash in<span class="sr-only"> in pesos</span>
        </label>
        <div class="mt-[11px] flex items-baseline justify-center text-[30px] font-bold leading-[45px] text-[#123a63]">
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
          class="mt-[12px] grid grid-cols-4 gap-[10px] px-[14px]"
          role="group"
          aria-label="Quick amounts"
        >
          <button
            v-for="chip in CHIPS"
            :key="chip"
            type="button"
            :aria-pressed="amount === chip"
            class="h-[32px] rounded-full bg-[#dde7f2] text-[12px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] aria-pressed:ring-2 aria-pressed:ring-[#123a63]"
            @click="pick(chip)"
          >
            {{ formatPesoTrim(chip) }}
          </button>
        </div>
        <p
          id="cashin-error"
          role="alert"
          class="mt-[7px] px-[22px] text-center text-[9px] font-medium text-[#b3261e]"
        >
          {{ error }}
        </p>
      </section>

      <!-- Number -->
      <section class="mx-[22px] mt-[20px] h-[111px] rounded-[25px] bg-white px-[22px] pt-[19px]">
        <p class="text-[10px] font-light text-[#123a63]">
          Cash in to this mobile number
        </p>
        <p class="mt-[4px] border-b border-[#123a63]/15 pb-[4px] text-[16px] font-bold text-[#0a0a0a]">
          {{ auth.user?.mobile }}
        </p>
        <p class="mt-[8px] text-[10px] font-light text-[#123a63]">
          This is your Pocketly number. The cashier will ask for it.
        </p>
      </section>

      <!-- Fee -->
      <dl class="mx-[22px] mt-[19px] rounded-[25px] bg-white px-[26px]">
        <div class="flex h-[43px] items-end justify-between border-b border-[#e5e9ef] pb-[7px]">
          <dt class="text-[10px] text-[#123a63]">
            Fee
          </dt>
          <dd class="text-[12px] font-bold text-[#123a63]">
            ₱0.00
          </dd>
        </div>
        <div class="flex h-[43px] items-start justify-between pt-[10px]">
          <dt class="text-[10px] text-[#123a63]">
            You will receive
          </dt>
          <dd class="text-[12px] font-bold text-[#123a63]">
            {{ formatPesoExact(amount) }}
          </dd>
        </div>
      </dl>

      <div class="mt-auto grid grid-cols-2 gap-[20px] px-[22px] pb-[22px] pt-8 lg:mt-8">
        <button
          type="submit"
          :aria-disabled="!ready"
          class="h-[46px] rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99]"
        >
          Send
        </button>
        <NuxtLink
          to="/"
          class="flex h-[46px] items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,rgba(11,21,59,0.5)_0%,rgba(21,58,110,0.5)_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
        >
          Cancel
        </NuxtLink>
      </div>
    </form>
  </div>
</template>
