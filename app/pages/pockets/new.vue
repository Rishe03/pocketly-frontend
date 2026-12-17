<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

definePageMeta({ layout: 'focus' })

// Limits shared with Edit pocket (utils/limits.ts, utils/pockets.ts)
const MIN_TARGET = POCKET_TARGET_MIN
const MAX_TARGET = POCKET_TARGET_MAX
const NAME_PATTERN = POCKET_NAME_PATTERN
const CHIPS = [100, 250, 500]

const account = useAccountStore()
const { record } = usePocketNotes()
const busy = ref(false) // a request is on its way: block a second tap

const name = ref('')
const targetText = ref('')
const lockUntil = ref('')
const deposit = ref(0)
const minDate = ref('') // tomorrow, set in the browser so server and browser always agree
const submitted = ref(false)
const formError = ref('')
const touched = reactive({ name: false, target: false, lock: false })

const nameInput = ref<HTMLInputElement | null>(null)
const targetInput = ref<HTMLInputElement | null>(null)
const lockInput = ref<HTMLInputElement | null>(null)

const round2 = (n: number) => Math.round(n * 100) / 100
const toDateInput = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

onMounted(() => {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  minDate.value = toDateInput(tomorrow)
})

const cleanName = computed(() => cleanPocketName(name.value))
const target = computed(() => Number(targetText.value.replace(/,/g, '')) || 0)

const errors = computed(() => {
  let nameError = ''
  if (!cleanName.value) nameError = 'Enter a name for your pocket.'
  else if (cleanName.value.length < 2 || !NAME_PATTERN.test(cleanName.value))
    nameError = 'Use 2 to 24 letters or numbers for the name.'
  else if (account.hasPocketNamed(cleanName.value))
    nameError = `You already have a pocket named “${cleanName.value}”. Pocket names must be different. Try a new name.`

  let targetError = ''
  if (!target.value) targetError = 'Enter your target amount.'
  else if (target.value < MIN_TARGET || target.value > MAX_TARGET)
    targetError = 'Enter an amount from ₱100 to ₱1,000,000.'

  const lockError
    = lockUntil.value && minDate.value && lockUntil.value < minDate.value
      ? 'Pick a date after today.'
      : ''

  let depositError = ''
  if (deposit.value > account.balance) depositError = 'Your Main Balance is not enough for that deposit.'
  else if (target.value > 0 && deposit.value > target.value)
    depositError = 'The opening deposit cannot be more than the target.'

  return { name: nameError, target: targetError, lock: lockError, deposit: depositError }
})

// Errors show after the field is left, or after the first Create attempt
const shown = computed(() => ({
  name: touched.name || submitted.value ? errors.value.name : '',
  target: touched.target || submitted.value ? errors.value.target : '',
  lock: touched.lock || submitted.value ? errors.value.lock : '',
  deposit: errors.value.deposit
}))

// Live preview card
const previewPercent = computed(() =>
  target.value > 0 ? Math.min(100, (deposit.value / target.value) * 100) : 0
)

function formatAmountText(raw: string) {
  let cleaned = raw.replace(/[^\d.]/g, '')
  const dot = cleaned.indexOf('.')
  if (dot !== -1) {
    cleaned = cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, '').slice(0, 2)
  }
  const [whole = '', decimals] = cleaned.split('.')
  const grouped = whole
    .slice(0, 9)
    .replace(/^0+(?=\d)/, '')
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return decimals !== undefined ? `${grouped || '0'}.${decimals}` : grouped
}

function onTargetInput(e: Event) {
  const el = e.target as HTMLInputElement
  targetText.value = formatAmountText(el.value)
  el.value = targetText.value
}

function canAdd(amount: number) {
  const next = deposit.value + amount
  return next <= account.balance && (target.value === 0 || next <= target.value)
}

function addDeposit(amount: number) {
  if (canAdd(amount)) deposit.value = round2(deposit.value + amount)
}

async function onSubmit() {
  submitted.value = true
  formError.value = ''
  const order = [
    ['name', nameInput],
    ['target', targetInput],
    ['lock', lockInput]
  ] as const
  const firstInvalid = order.find(([key]) => errors.value[key])
  if (firstInvalid) {
    await nextTick()
    firstInvalid[1].value?.focus()
    return
  }
  if (errors.value.deposit) return

  if (busy.value) return
  busy.value = true
  const result = await account.createPocket({
    name: cleanName.value,
    target: target.value,
    lockUntil: lockUntil.value || null,
    deposit: deposit.value
  })
  busy.value = false
  if (!result.ok) {
    formError.value = result.message
    return
  }
  record({ action: 'created', name: cleanName.value, amount: target.value, pocketId: result.id })
  await navigateTo('/pockets')
}

const labelCls = 'block pl-2.5 text-[11px] font-bold text-[#4a5b73] lg:text-sm'
const inputCls
  = 'mt-3.75 h-11.5 w-full rounded-[10px] border-[0.6px] border-[#808080]/30 bg-white px-4.5 text-[11px] text-brand-900 outline-none placeholder:text-[#4a5b73]/40 focus-visible:border-brand-700 focus-visible:ring-2 focus-visible:ring-brand-700/30 aria-invalid:border-[#b3261e] lg:h-12 lg:text-sm'
</script>

<template>
  <div class="flex flex-1 flex-col">
    <FeaturesScreenHeader
      title="New goal pocket"
      back-to="/pockets"
      back-label="Back to Goal Pockets"
    />

    <!-- Live preview -->
    <section
      aria-label="Pocket preview"
      class="mx-8.25 mt-2 flex h-24 items-start rounded-[25px] bg-[linear-gradient(90deg,#0b1f3b_0%,#153a6e_74.519%,#2f5d8c_99.99%)] pl-4.25 pr-2.75 pt-5.5 shadow-[0_4px_5px_rgba(0,0,0,0.25)] backdrop-blur-[2px]"
    >
      <span class="grid size-13 shrink-0 place-items-center rounded-[14px] bg-white/15">
        <UiPocketJar
          :percent="previewPercent"
          light
        />
      </span>
      <div class="ml-2.5 min-w-0 flex-1 pt-1">
        <p
          class="truncate text-[12px] font-bold text-white"
          :class="{ 'text-white/60': !cleanName }"
        >
          {{ cleanName || 'Pocket name' }}
        </p>
        <p class="text-[12px] text-white/80">
          {{ formatPesoTrim(deposit) }} of {{ formatPesoTrim(target) }}
        </p>
        <UiProgressBar
          :value="previewPercent"
          label="Opening deposit progress"
          size-class="-ml-1.5 mt-1.5 h-1.75 rounded-full"
          track-class="bg-white/30"
          fill-class="rounded-full bg-white"
        />
      </div>
    </section>

    <form
      class="flex flex-1 flex-col px-8.25"
      novalidate
      @submit.prevent="onSubmit"
    >
      <!-- Name -->
      <label
        for="pocket-name"
        :class="[labelCls, 'mt-7.5']"
      >Pocket name</label>
      <input
        id="pocket-name"
        ref="nameInput"
        v-model="name"
        type="text"
        :maxlength="POCKET_NAME_MAX"
        autocomplete="off"
        placeholder="Enter pocket name"
        :class="inputCls"
        :aria-invalid="!!shown.name"
        :aria-describedby="shown.name ? 'name-error' : undefined"
        @blur="touched.name = true"
      >
      <UiFieldError
        v-if="shown.name"
        id="name-error"
      >
        {{ shown.name }}
      </UiFieldError>

      <!-- Target -->
      <label
        for="pocket-target"
        :class="[labelCls, 'mt-4.25']"
      >
        Target amount<span class="sr-only"> in pesos</span>
      </label>
      <input
        id="pocket-target"
        ref="targetInput"
        :value="targetText"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        placeholder="Enter target amount"
        :class="inputCls"
        :aria-invalid="!!shown.target"
        :aria-describedby="shown.target ? 'target-error' : undefined"
        @input="onTargetInput"
        @blur="touched.target = true"
      >
      <UiFieldError
        v-if="shown.target"
        id="target-error"
      >
        {{ shown.target }}
      </UiFieldError>

      <!-- Lock date -->
      <label
        for="pocket-lock"
        :class="[labelCls, 'mt-4.25']"
      >Lock until (Optional)</label>
      <input
        id="pocket-lock"
        ref="lockInput"
        v-model="lockUntil"
        type="date"
        :min="minDate || undefined"
        max="2100-12-31"
        :class="inputCls"
        :aria-invalid="!!shown.lock"
        aria-describedby="lock-note lock-error"
        @blur="touched.lock = true"
      >
      <UiFieldError
        v-if="shown.lock"
        id="lock-error"
      >
        {{ shown.lock }}
      </UiFieldError>
      <p
        id="lock-note"
        class="mt-3.75 w-full pl-2.5 text-[10px] text-[#4a5b73] lg:text-xs"
      >
        You cannot withdraw from this pocket until this date. You can still add money.
      </p>

      <!-- Opening deposit -->
      <div class="mt-3.25 flex items-baseline justify-between pl-2.5">
        <span class="text-[11px] font-bold text-[#4a5b73] lg:text-sm">Opening deposit from Main Balance</span>
        <span class="flex items-baseline gap-2 text-[11px] font-bold text-brand-900 lg:text-sm">
          {{ formatPesoTrim(deposit) }}
          <button
            v-if="deposit > 0"
            type="button"
            class="text-[10px] font-medium text-[#4a5b73] underline lg:text-xs"
            @click="deposit = 0"
          >
            Clear
          </button>
        </span>
      </div>
      <div
        class="mt-4.75 flex gap-3"
        role="group"
        aria-label="Add to opening deposit"
      >
        <button
          v-for="chip in CHIPS"
          :key="chip"
          type="button"
          :disabled="!canAdd(chip)"
          class="h-7.5 w-25 max-w-[30%] flex-1 rounded-full bg-[#dde4ee] text-[10px] font-semibold text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-40 lg:h-9 lg:text-xs"
          @click="addDeposit(chip)"
        >
          +{{ chip }}
        </button>
      </div>
      <p class="mt-2.5 pl-2.5 text-[10px] text-[#4a5b73] lg:text-xs">
        Main Balance {{ formatPesoTrim(account.balance) }}
      </p>
      <UiFieldError v-if="shown.deposit">
        {{ shown.deposit }}
      </UiFieldError>
      <UiFieldError v-if="formError">
        {{ formError }}
      </UiFieldError>

      <div class="mt-auto pb-4.25 pt-6 lg:mt-8 lg:pb-0">
        <button
          type="submit"
          :disabled="busy"
          :aria-busy="busy"
          class="mx-auto flex h-11.5 w-full max-w-69.25 items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:h-12 lg:text-sm"
        >
          Create pocket
        </button>
      </div>
    </form>
  </div>
</template>
