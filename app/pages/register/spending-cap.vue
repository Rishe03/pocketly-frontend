<script setup lang="ts">
import { useRegistrationStore } from '~/stores/registration'

definePageMeta({
  layout: 'auth',
  // The MPIN must be set first
  middleware: () => {
    if (!useRegistrationStore().mpinSet) return navigateTo('/register/mpin')
  }
})

// Same cap limits as Settings and Insights (utils/limits.ts)
const CAP_ERROR = `Enter an amount from ${formatPesoTrim(CAP_MIN)} to ${formatPesoTrim(CAP_MAX)}.`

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
const amountValid = computed(() => amount.value >= CAP_MIN && amount.value <= CAP_MAX)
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
  cents.value = Math.min(Number(digits || '0'), CAP_MAX * 100)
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
  = 'block min-h-18.5 cursor-pointer rounded-[20px] border border-[#808080]/10 bg-white px-6.5 pb-4 pt-5.25 has-checked:border-brand-900 has-focus-visible:ring-2 has-focus-visible:ring-brand-700/40 lg:pb-5.25'
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col lg:min-h-0 lg:max-w-115 lg:py-12">
    <FeaturesAuthStepHeader
      title="Spending cap"
      :step="5"
      :total="5"
      back-to="/register/mpin"
      back-label="Back to create your MPIN"
    />

    <h1 class="mt-5.5 pl-8.5 pr-6 text-[25px] font-semibold text-brand-900 lg:text-[32px]">
      Your daily spending cap
    </h1>
    <p class="mt-2.25 pl-9 pr-7 text-[11px] font-medium text-black/60 lg:text-sm">
      Do you want a limit on how much you spend each day? It is optional, and it’s your choice.
    </p>

    <form
      class="flex flex-1 flex-col"
      novalidate
      @submit.prevent="onContinue"
    >
      <fieldset class="mt-8.5 px-5.5">
        <legend class="sr-only">
          Daily spending cap
        </legend>

        <div class="flex flex-col gap-4">
          <label :class="optionCls">
            <input
              ref="firstOption"
              v-model="choice"
              type="radio"
              name="cap"
              value="own"
              class="sr-only"
            >
            <span class="block text-[11px] font-semibold text-brand-900 lg:text-sm">Set my own cap</span>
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
            <span class="block text-[11px] font-semibold text-brand-900 lg:text-sm">No cap for now</span>
            <span class="block text-[11px] text-black/50 lg:text-xs">
              Spend freely. You can add a cap later.
            </span>
          </label>
        </div>

        <div
          v-if="choice === 'own'"
          class="mt-7.5 rounded-[20px] bg-white px-5 pb-8.5 pt-6 min-[360px]:px-6.75"
        >
          <label
            for="cap-amount"
            class="block text-[11px] font-semibold text-brand-900 lg:text-sm"
          >
            My maximum per day
          </label>

          <div
            class="mt-5.5 flex h-9.75 items-center border-b border-brand-900/60 text-[30px] font-bold leading-9 text-brand-900 focus-within:shadow-[0_2px_0_0_#153a6e]"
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
            class="mt-1.5 min-h-3.5 text-[10px] font-medium text-[#b3261e] lg:text-xs"
            role="alert"
          >
            {{ showError && !amountValid ? CAP_ERROR : '' }}
          </p>

          <p
            id="cap-note"
            class="mt-2 max-w-71.5 text-[11px] text-black/50 lg:max-w-none lg:text-xs"
          >
            Cash-outs, transfers and bank transfers from your Main Balance count toward it. You get a
            warning at 80% and spending is blocked at 100%. Moving money into your own pocket does not
            count.
          </p>
        </div>
      </fieldset>

      <p
        class="text-center text-[11px] text-black/50 lg:text-xs"
        :class="choice === 'own' ? 'mt-2.25' : 'mt-4'"
      >
        You can change this any time in the Settings.
      </p>

      <div class="mt-auto px-14.5 pb-9.25 pt-6 lg:mt-10 lg:pb-0">
        <button
          type="submit"
          :aria-disabled="!canContinue"
          class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99] lg:h-12 lg:text-sm"
        >
          {{ buttonLabel }}
        </button>
      </div>
    </form>
  </div>
</template>
