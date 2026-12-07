<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

const props = defineProps<{ pocketId?: string }>()
const emit = defineEmits<{ close: [] }>()

const account = useAccountStore()

const preselected = props.pocketId ? account.getPocket(props.pocketId) : undefined
const selectedId = ref(preselected && preselected.saved < preselected.target ? preselected.id : '')
const amountText = ref('')
const formError = ref('')

const pocket = computed(() => account.getPocket(selectedId.value))
const amount = computed(() => parseAmountText(amountText.value))
const remaining = computed(() =>
  pocket.value ? roundPeso(pocket.value.target - pocket.value.saved) : 0
)
const maxAllowed = computed(() => Math.max(0, Math.min(account.balance, remaining.value)))

const newSaved = computed(() => roundPeso((pocket.value?.saved ?? 0) + amount.value))
const newPercent = computed(() =>
  pocket.value && pocket.value.target > 0
    ? Math.min(100, Math.round((newSaved.value / pocket.value.target) * 100))
    : 0
)

const error = computed(() => {
  if (!pocket.value || amount.value === 0) return ''
  if (amount.value > account.balance) return 'Your Main Balance is not enough for that.'
  if (amount.value > remaining.value)
    return `This pocket only needs ${formatPesoExact(remaining.value)} more to reach its goal.`
  return ''
})
const ready = computed(() => !!pocket.value && amount.value > 0 && !error.value)
const buttonLabel = computed(() => {
  if (!pocket.value) return 'Choose a pocket'
  if (amount.value === 0) return 'Enter an amount to move'
  return `Move ${formatPesoExact(amount.value)} to ${pocket.value.name}`
})

const CHIPS = [100, 250, 500]
const canAdd = (n: number) => !!pocket.value && amount.value + n <= maxAllowed.value + 1e-9

function addChip(n: number) {
  formError.value = ''
  amountText.value = formatAmountText(String(roundPeso(amount.value + n)))
}
function useMax() {
  formError.value = ''
  amountText.value = formatAmountText(String(maxAllowed.value))
}

function onSubmit() {
  if (!ready.value || !pocket.value) return
  const result = account.allocate(pocket.value.id, amount.value)
  if (!result.ok) {
    formError.value = result.message
    return
  }
  emit('close')
}

const chipCls
  = 'h-[30px] w-[67px] rounded-[8px] bg-[#e4eaf2] text-[10px] font-semibold text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] disabled:cursor-not-allowed disabled:opacity-40'
</script>

<template>
  <form
    class="pb-[17px]"
    novalidate
    @submit.prevent="onSubmit"
  >
    <div class="flex items-center justify-between pl-[32px] pr-[12px] pt-[28px]">
      <h2 class="text-[15px] font-semibold text-[#0b153b]">
        Allocate to pocket
      </h2>
      <button
        type="button"
        aria-label="Close"
        class="grid size-[40px] place-items-center rounded-full text-[#0b153b] focus-visible:outline-2 focus-visible:outline-[#153a6e]"
        @click="emit('close')"
      >
        <UIcon
          name="i-lucide-x"
          class="size-5"
          aria-hidden="true"
        />
      </button>
    </div>

    <div class="mx-[31px] mt-[7px] flex h-[66px] items-center gap-[19px] rounded-[15px] bg-[#c9d6e5]/45 pl-[17px]">
      <span class="grid size-[40px] place-items-center rounded-[12px] bg-[linear-gradient(135deg,#0b1f3b,#2f5d8c)] text-white">
        <UIcon
          name="i-lucide-wallet"
          class="size-5"
          aria-hidden="true"
        />
      </span>
      <div>
        <p class="text-[9px] font-medium text-black/50">
          From Main Balance
        </p>
        <p class="text-[15px] font-bold leading-[20px] text-black">
          {{ formatPesoTrim(account.balance) }}
        </p>
      </div>
    </div>

    <p
      v-if="account.pockets.length === 0"
      class="mx-[33px] mt-[20px] text-[11px] text-[#4a5b73]"
    >
      You have no pockets yet.
      <NuxtLink
        to="/pockets/new"
        class="font-semibold underline"
      >Create one first</NuxtLink>.
    </p>

    <template v-else>
      <fieldset class="mt-[14px]">
        <legend class="pl-[33px] text-[9px] font-semibold text-black/50">
          To pocket
        </legend>
        <div class="mt-[9px] grid grid-cols-2 gap-x-[14px] gap-y-[9px] px-[31px]">
          <label
            v-for="p in account.pockets"
            :key="p.id"
            class="block h-[47px] cursor-pointer rounded-[12px] border border-transparent bg-[#c9d6e5]/45 pl-[15px] pt-[9px] has-checked:border-[#7f97b8] has-checked:bg-white has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:ring-2 has-focus-visible:ring-[#153a6e]/40"
          >
            <input
              v-model="selectedId"
              type="radio"
              name="allocate-to"
              :value="p.id"
              :disabled="p.saved >= p.target"
              class="sr-only"
              @change="formError = ''"
            >
            <span class="block truncate pr-2 text-[10px] font-semibold text-black">{{ p.name }}</span>
            <span class="block text-[8px] text-black">
              {{ p.saved >= p.target ? 'Goal reached' : `${formatPesoTrim(p.saved)}/${formatPesoTrim(p.target)}` }}
            </span>
          </label>
        </div>
      </fieldset>

      <label
        for="allocate-amount"
        class="mt-[15px] block pl-[38px] text-[9px] font-medium text-black/50"
      >
        Amount<span class="sr-only"> in pesos</span>
      </label>
      <div class="ml-[38px] mr-[34px] mt-[9px]">
        <UiAmountInput
          id="allocate-amount"
          v-model="amountText"
          size-class="h-[43px] text-[30px] leading-[36px]"
          :aria-invalid="!!(error || formError)"
          aria-describedby="allocate-error"
        />
      </div>

      <div
        class="mt-[10px] flex justify-center gap-[9.5px]"
        role="group"
        aria-label="Quick amounts"
      >
        <button
          v-for="chip in CHIPS"
          :key="chip"
          type="button"
          :class="chipCls"
          :disabled="!canAdd(chip)"
          @click="addChip(chip)"
        >
          +{{ chip }}
        </button>
        <button
          type="button"
          :class="chipCls"
          :disabled="!pocket || maxAllowed <= 0"
          @click="useMax"
        >
          Max
        </button>
      </div>

      <p
        id="allocate-error"
        role="alert"
        class="px-[33px] text-[9px] font-medium text-[#b3261e]"
        :class="error || formError ? 'mt-[8px]' : ''"
      >
        {{ error || formError }}
      </p>

      <div
        v-if="pocket"
        class="ml-[31px] mt-[23px] h-[51px] w-[325px] rounded-[15px] bg-[#c9d6e5]/45 pt-[10px]"
      >
        <div class="flex items-baseline justify-between pl-[13px] pr-[20px]">
          <span class="text-[8px] font-medium text-black/50">{{ pocket.name }} Transfer</span>
          <span class="text-[7px] font-semibold text-black">{{ formatPesoTrim(newSaved) }} - {{ newPercent }}%</span>
        </div>
        <div class="mx-[11px] mt-[7px]">
          <UiProgressBar
            :value="newPercent"
            :label="`${pocket.name} progress after this move`"
            size-class="h-[10px] rounded-full"
            track-class="bg-white/70"
            fill-class="rounded-full bg-[linear-gradient(90deg,#0b1f3b,#2f5d8c)]"
          />
        </div>
      </div>

      <div class="mt-[17px] px-[58px]">
        <button
          type="submit"
          :aria-disabled="!ready"
          class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] px-2 text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99]"
        >
          {{ buttonLabel }}
        </button>
      </div>
    </template>
  </form>
</template>
