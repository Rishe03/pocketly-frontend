<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

const props = defineProps<{ pocketId?: string }>()
const emit = defineEmits<{ close: [] }>()

const account = useAccountStore()

const preselected = props.pocketId ? account.getPocket(props.pocketId) : undefined
const selectedId = ref(preselected && preselected.saved < preselected.target ? preselected.id : '')
const amountText = ref('')
const formError = ref('')
const busy = ref(false) // a request is on its way: block a second tap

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

async function onSubmit() {
  if (busy.value) return
  if (!ready.value || !pocket.value) return
  busy.value = true
  const result = await account.allocate(pocket.value.id, amount.value)
  busy.value = false
  if (!result.ok) {
    formError.value = result.message
    return
  }
  emit('close')
}

const chipCls
  = 'h-7.5 w-16.75 rounded-[8px] bg-[#e4eaf2] text-[10px] font-semibold text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-40'
</script>

<template>
  <form
    class="pb-4.25"
    novalidate
    @submit.prevent="onSubmit"
  >
    <div class="flex items-center justify-between pl-8 pr-3 pt-7">
      <h2 class="text-[15px] font-semibold text-brand-900">
        Allocate to pocket
      </h2>
      <button
        type="button"
        aria-label="Close"
        class="grid size-10 place-items-center rounded-full text-brand-900 focus-visible:outline-2 focus-visible:outline-brand-700"
        @click="emit('close')"
      >
        <UIcon
          name="i-lucide-x"
          class="size-5"
          aria-hidden="true"
        />
      </button>
    </div>

    <div class="mx-7.75 mt-1.75 flex h-16.5 items-center gap-4.75 rounded-[15px] bg-[#c9d6e5]/45 pl-4.25">
      <span class="grid size-10 place-items-center rounded-[12px] bg-[linear-gradient(135deg,#0b1f3b,#2f5d8c)] text-white">
        <UIcon
          name="i-lucide-wallet"
          class="size-5"
          aria-hidden="true"
        />
      </span>
      <div>
        <p class="text-[10px] font-medium text-black/50">
          From Main Balance
        </p>
        <p class="text-[15px] font-bold leading-5 text-black">
          {{ formatPesoTrim(account.balance) }}
        </p>
      </div>
    </div>

    <p
      v-if="account.pockets.length === 0"
      class="mx-8.25 mt-5 text-[11px] text-[#4a5b73]"
    >
      You have no pockets yet.
      <NuxtLink
        to="/pockets/new"
        class="font-semibold underline"
      >Create one first</NuxtLink>.
    </p>

    <template v-else>
      <fieldset class="mt-3.5">
        <legend class="pl-8.25 text-[10px] font-semibold text-black/50">
          To pocket
        </legend>
        <div class="mt-2.25 grid grid-cols-2 gap-x-3.5 gap-y-2.25 px-7.75">
          <label
            v-for="p in account.pockets"
            :key="p.id"
            class="block h-11.75 cursor-pointer rounded-[12px] border border-transparent bg-[#c9d6e5]/45 pl-3.75 pt-2.25 has-checked:border-[#7f97b8] has-checked:bg-white has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:ring-2 has-focus-visible:ring-brand-700/40"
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
            <span class="block text-[10px] text-black">
              {{ p.saved >= p.target ? 'Goal reached' : `${formatPesoTrim(p.saved)}/${formatPesoTrim(p.target)}` }}
            </span>
          </label>
        </div>
      </fieldset>

      <label
        for="allocate-amount"
        class="mt-3.75 block pl-9.5 text-[10px] font-medium text-black/50"
      >
        Amount<span class="sr-only"> in pesos</span>
      </label>
      <div class="ml-9.5 mr-8.5 mt-2.25">
        <UiAmountInput
          id="allocate-amount"
          v-model="amountText"
          size-class="h-10.75 text-[30px] leading-9"
          :aria-invalid="!!(error || formError)"
          aria-describedby="allocate-error"
        />
      </div>

      <div
        class="mt-2.5 flex justify-center gap-[9.5px]"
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
        class="px-8.25 text-[10px] font-medium text-[#b3261e]"
        :class="error || formError ? 'mt-2' : ''"
      >
        {{ error || formError }}
      </p>

      <div
        v-if="pocket"
        class="ml-7.75 mt-5.75 h-12.75 w-81.25 rounded-[15px] bg-[#c9d6e5]/45 pt-2.5"
      >
        <div class="flex items-baseline justify-between pl-3.25 pr-5">
          <span class="text-[10px] font-medium text-black/50">{{ pocket.name }} Transfer</span>
          <span class="text-[10px] font-semibold text-black">{{ formatPesoTrim(newSaved) }} - {{ newPercent }}%</span>
        </div>
        <div class="mx-2.75 mt-1.75">
          <UiProgressBar
            :value="newPercent"
            :label="`${pocket.name} progress after this move`"
            size-class="h-2.5 rounded-full"
            track-class="bg-white/70"
            fill-class="rounded-full bg-[linear-gradient(90deg,#0b1f3b,#2f5d8c)]"
          />
        </div>
      </div>

      <div class="mt-4.25 px-14.5">
        <button
          type="submit"
          :disabled="busy"
          :aria-busy="busy"
          :aria-disabled="!ready"
          class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] px-2 text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99]"
        >
          {{ buttonLabel }}
        </button>
      </div>
    </template>
  </form>
</template>
