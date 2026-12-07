<script setup lang="ts">
import { useRegistrationStore } from '~/stores/registration'

definePageMeta({
  layout: 'auth',
  // The MPIN must be set first
  middleware: () => {
    if (!useRegistrationStore().mpinSet) return navigateTo('/register/mpin')
  }
})

// Cap limits (my addition, not in Figma). Keep the error text below in sync.
const MIN_CAP = 100
const MAX_CAP = 500_000
const CAP_ERROR = 'Enter an amount from ₱100 to ₱500,000.'

const registration = useRegistrationStore()

const choice = ref<'own' | 'none' | null>(null)
const cents = ref(0)
const showError = ref(false)
const firstOption = ref<HTMLInputElement | null>(null)
const amountInput = ref<HTMLInputElement | null>(null)

const pesoFormat = new Intl.NumberFormat('en-PH', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})
const amount = computed(() => cents.value / 100)
const display = computed(() => pesoFormat.format(amount.value))
const amountValid = computed(() => amount.value >= MIN_CAP && amount.value <= MAX_CAP)
const canContinue = computed(
  () => choice.value === 'none' || (choice.value === 'own' && amountValid.value)
)
const buttonLabel = computed(() => {
  if (choice.value === null) return 'Choose an option to continue'
  if (choice.value === 'own' && !amountValid.value) return 'Enter your daily cap'
  return 'Continue'
})

watch(choice, () => {
  showError.value = false
})

// ATM-style typing: digits push in from the right, so it always reads 0.00, 0.05, 0.50, 5.00...
function onAmountInput(e: Event) {
  const el = e.target as HTMLInputElement
  const digits = el.value.replace(/\D/g, '').slice(0, 9)
  cents.value = Math.min(Number(digits || '0'), MAX_CAP * 100)
  showError.value = false
  el.value = display.value
  el.setSelectionRange(el.value.length, el.value.length)
}

async function onContinue() {
  if (!canContinue.value) {
    if (choice.value === 'own') {
      showError.value = true
      amountInput.value?.focus()
    } else {
      firstOption.value?.focus()
    }
    return
  }
  registration.setDailyCap(choice.value === 'own' ? amount.value : null)
  await navigateTo('/register/success')
}

const optionCls
  = 'block h-[74px] cursor-pointer rounded-[20px] border border-[#808080]/10 bg-white px-[26px] pt-[21px] has-checked:border-[#0b153b] has-focus-visible:ring-2 has-focus-visible:ring-[#153a6e]/40 lg:h-auto lg:pb-[21px]'
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col lg:min-h-0 lg:max-w-[460px] lg:py-12">
    <FeaturesAuthStepHeader
      title="Spending cap"
      :step="5"
      back-to="/register/mpin"
      back-label="Back to create your MPIN"
    />

    <h1 class="mt-[22px] pl-[34px] text-[25px] font-semibold text-[#0b153b] lg:text-[32px]">
      Your daily spending cap
    </h1>
    <p class="mt-[9px] pl-[36px] pr-[28px] text-[11px] font-medium text-black/60 lg:text-sm">
      Do you want a limit on how much you spend each day? It is optional, and it’s your choice.
    </p>

    <form
      class="flex flex-1 flex-col"
      novalidate
      @submit.prevent="onContinue"
    >
      <fieldset class="mt-[34px] px-[22px]">
        <legend class="sr-only">
          Daily spending cap
        </legend>

        <div class="flex flex-col gap-[16px]">
          <label :class="optionCls">
            <input
              ref="firstOption"
              v-model="choice"
              type="radio"
              name="cap"
              value="own"
              class="sr-only"
            >
            <span class="block text-[11px] font-semibold text-[#0b153b] lg:text-sm">Set my own cap</span>
            <span class="block text-[11px] text-black/50 lg:text-xs">
              Type the most you want to spend in a day.
            </span>
          </label>

          <label :class="optionCls">
            <input
              v-model="choice"
              type="radio"
              name="cap"
              value="none"
              class="sr-only"
            >
            <span class="block text-[11px] font-semibold text-[#0b153b] lg:text-sm">No cap for now</span>
            <span class="block text-[11px] text-black/50 lg:text-xs">
              Spend freely. You can add a cap later.
            </span>
          </label>
        </div>

        <div
          v-if="choice === 'own'"
          class="mt-[30px] rounded-[20px] bg-white px-[27px] pb-[34px] pt-[24px]"
        >
          <label
            for="cap-amount"
            class="block text-[11px] font-semibold text-[#0b153b] lg:text-sm"
          >
            My maximum per day
          </label>

          <div
            class="mt-[22px] flex h-[39px] items-center border-b border-[#0b153b]/60 text-[30px] font-bold leading-[36px] text-[#0b153b] focus-within:shadow-[0_2px_0_0_#153a6e]"
            style="font-family: Inter, sans-serif"
          >
            <span aria-hidden="true">₱</span>
            <input
              id="cap-amount"
              ref="amountInput"
              :value="display"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              maxlength="14"
              class="min-w-0 flex-1 bg-transparent outline-none"
              :aria-invalid="showError && !amountValid"
              aria-describedby="cap-note cap-error"
              @input="onAmountInput"
            >
          </div>

          <p
            id="cap-error"
            class="mt-[6px] min-h-[14px] text-[9px] font-medium text-[#b3261e] lg:text-xs"
            role="alert"
          >
            {{ showError && !amountValid ? CAP_ERROR : '' }}
          </p>

          <p
            id="cap-note"
            class="mt-[8px] max-w-[286px] text-[11px] text-black/50 lg:max-w-none lg:text-xs"
          >
            Cash-outs, transfers and bank transfers from your Main Balance count toward it. You get a
            warning at 80% and spending is blocked at 100%. Moving money into your own pocket does not
            count.
          </p>
        </div>
      </fieldset>

      <p
        class="text-center text-[11px] text-black/50 lg:text-xs"
        :class="choice === 'own' ? 'mt-[9px]' : 'mt-[16px]'"
      >
        You can change this any time in the Settings.
      </p>

      <div class="mt-auto px-[58px] pb-[37px] pt-6 lg:mt-10 lg:pb-0">
        <button
          type="submit"
          :aria-disabled="!canContinue"
          class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99] lg:h-12 lg:text-sm"
        >
          {{ buttonLabel }}
        </button>
      </div>
    </form>
  </div>
</template>
