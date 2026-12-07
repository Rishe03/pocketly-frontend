<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

const props = defineProps<{ pocketId: string }>()
const emit = defineEmits<{ close: [] }>()

const account = useAccountStore()

const pocket = computed(() => account.getPocket(props.pocketId))
const saved = computed(() => pocket.value?.saved ?? 0)
const amountText = ref('')
const destination = ref<'balance' | 'cashier'>('balance')
const formError = ref('')

const amount = computed(() => parseAmountText(amountText.value))
const error = computed(() =>
  amount.value > saved.value ? `You only have ${formatPesoExact(saved.value)} in this pocket.` : ''
)
const ready = computed(() => amount.value > 0 && !error.value)

const percentOf = (value: number) =>
  pocket.value && pocket.value.target > 0
    ? Math.max(0, Math.min(100, Math.round((value / pocket.value.target) * 100)))
    : 0
const impact = computed(
  () =>
    `${pocket.value?.name} goes from ${percentOf(saved.value)}% to ${percentOf(saved.value - amount.value)}% of your goal.`
)

const buttonLabel = computed(() => {
  if (amount.value === 0) return 'Enter an amount to withdraw'
  return destination.value === 'balance'
    ? `Move ${formatPesoExact(amount.value)} to Main Balance`
    : `Withdraw ${formatPesoExact(amount.value)} as cash`
})

const QUICK = [500, 1000, 2000]
function setAmount(value: number) {
  formError.value = ''
  amountText.value = formatAmountText(String(value))
}

function onSubmit() {
  if (!ready.value) return
  const result = account.withdraw(props.pocketId, amount.value, destination.value)
  if (!result.ok) {
    formError.value = result.message
    return
  }
  emit('close')
}

const chipCls
  = 'h-[27px] rounded-[15px] bg-[#dde7f2] text-[12px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] disabled:cursor-not-allowed disabled:opacity-40'
const optionCls
  = 'flex h-[43px] cursor-pointer items-center gap-[10px] rounded-[10px] border-[0.6px] border-transparent bg-[#dde7f2] pl-[12px] has-checked:border-[#123a63] has-focus-visible:ring-2 has-focus-visible:ring-[#153a6e]/40'
</script>

<template>
  <form
    v-if="pocket"
    class="pb-[17px]"
    novalidate
    @submit.prevent="onSubmit"
  >
    <div class="flex items-center justify-between pl-[24px] pr-[21px] pt-[18px]">
      <h2 class="min-w-0 truncate text-[16px] font-bold text-[#0a0a0a]">
        Withdraw from {{ pocket.name }}
      </h2>
      <button
        type="button"
        aria-label="Close"
        class="grid size-[34px] shrink-0 place-items-center rounded-full bg-[#dde7f2] text-[#0b153b] focus-visible:outline-2 focus-visible:outline-[#153a6e]"
        @click="emit('close')"
      >
        <UIcon
          name="i-lucide-x"
          class="size-4"
          aria-hidden="true"
        />
      </button>
    </div>

    <label
      for="withdraw-amount"
      class="block pl-[24px] text-[10px] text-black"
    >
      Amount<span class="sr-only"> in pesos</span>
    </label>
    <div class="mt-[10px] px-[24px]">
      <UiAmountInput
        id="withdraw-amount"
        v-model="amountText"
        size-class="h-[34px] text-[25px] leading-[30px]"
        :aria-invalid="!!(error || formError)"
        aria-describedby="withdraw-error"
      />
    </div>

    <div
      class="mt-[13px] grid grid-cols-4 gap-[13px] px-[24px]"
      role="group"
      aria-label="Quick amounts"
    >
      <button
        v-for="q in QUICK"
        :key="q"
        type="button"
        :class="chipCls"
        :disabled="q > saved"
        @click="setAmount(q)"
      >
        {{ formatPesoTrim(q) }}
      </button>
      <button
        type="button"
        :class="chipCls"
        :disabled="saved <= 0"
        @click="setAmount(saved)"
      >
        All
      </button>
    </div>

    <p
      id="withdraw-error"
      role="alert"
      class="px-[25px] text-[9px] font-medium text-[#b3261e]"
      :class="error || formError ? 'mt-[8px]' : ''"
    >
      {{ error || formError }}
    </p>

    <fieldset class="mt-[19px]">
      <legend class="pl-[21px] text-[11px] font-bold text-[#4a5b73]/80">
        Where should it go?
      </legend>
      <div class="mt-[9.5px] flex flex-col gap-[9px] px-[25px]">
        <label :class="optionCls">
          <input
            v-model="destination"
            type="radio"
            name="withdraw-to"
            value="balance"
            class="sr-only"
          >
          <span class="grid size-[29px] shrink-0 place-items-center rounded-full bg-white text-[#123a63]">
            <UIcon
              name="i-lucide-wallet"
              class="size-[15px]"
              aria-hidden="true"
            />
          </span>
          <span class="text-black/80">
            <span class="block text-[9px] font-bold">Move to Main Balance</span>
            <span class="block text-[8px]">Instant and free. Spend it any time.</span>
          </span>
        </label>
        <label :class="optionCls">
          <input
            v-model="destination"
            type="radio"
            name="withdraw-to"
            value="cashier"
            class="sr-only"
          >
          <span class="grid size-[29px] shrink-0 place-items-center rounded-full bg-white text-[#123a63]">
            <UIcon
              name="i-lucide-arrow-up-to-line"
              class="size-[15px]"
              aria-hidden="true"
            />
          </span>
          <span class="text-black/80">
            <span class="block text-[9px] font-bold">Withdraw as cash</span>
            <span class="block text-[8px]">Collect it at a partner cashier.</span>
          </span>
        </label>
      </div>
    </fieldset>

    <p
      v-if="amount > 0 && !error"
      class="mx-[27px] mt-[20px] flex h-[25px] items-center gap-[8px] rounded-[10px] bg-[#fff4db] pl-[14px] pr-3 text-[8px] text-black/80"
    >
      <UIcon
        name="i-lucide-circle-alert"
        class="size-[14px] shrink-0 text-[#6b4300]"
        aria-hidden="true"
      />
      {{ impact }}
    </p>

    <div class="mt-[28px] px-[58px]">
      <button
        type="submit"
        :aria-disabled="!ready"
        class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] px-2 text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99]"
      >
        {{ buttonLabel }}
      </button>
    </div>
  </form>
</template>
