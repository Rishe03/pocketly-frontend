<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

// Edit pocket (no Figma frame; styled like the Allocate / Withdraw sheets).
// Rules live in account.updatePocket; the same checks run here first so errors show as you type.
const props = defineProps<{ pocketId: string }>()
const emit = defineEmits<{ close: [] }>()

const account = useAccountStore()
const pocket = computed(() => account.getPocket(props.pocketId))

const start = pocket.value
const name = ref(start?.name ?? '')
const targetText = ref(start ? formatAmountText(String(start.target)) : '')
const useLock = ref(!!start?.lockUntil)
const lockUntil = ref(start?.lockUntil ?? '')
const formError = ref('')
const submitted = ref(false)

const lockedNow = computed(() => (pocket.value ? isPocketLocked(pocket.value) : false))
const tomorrow = addDaysISO(todayISO(), 1)
// While locked, the date can only move later
const minDate = computed(() => (lockedNow.value && pocket.value?.lockUntil && pocket.value.lockUntil > tomorrow ? pocket.value.lockUntil : tomorrow))

const cleanName = computed(() => cleanPocketName(name.value))
const target = computed(() => parseAmountText(targetText.value))
const newLock = computed(() => (useLock.value ? lockUntil.value || null : null))

const errors = computed(() => {
  const p = pocket.value
  const out = { name: '', target: '', lock: '' }
  if (!p) return out
  if (!cleanName.value) out.name = 'Enter a name for your pocket.'
  else if (cleanName.value.length < 2 || !POCKET_NAME_PATTERN.test(cleanName.value))
    out.name = `Use 2 to ${POCKET_NAME_MAX} letters or numbers for the name.`
  else if (account.pockets.some(o => o.id !== p.id && o.name.trim().toLowerCase() === cleanName.value.toLowerCase()))
    out.name = `You already have a pocket named “${cleanName.value}”. Try a new name.`

  if (!target.value) out.target = 'Enter your target amount.'
  else if (target.value < POCKET_TARGET_MIN || target.value > POCKET_TARGET_MAX)
    out.target = `Enter an amount from ${formatPesoTrim(POCKET_TARGET_MIN)} to ${formatPesoTrim(POCKET_TARGET_MAX)}.`
  else if (target.value < p.saved) out.target = `The target cannot be less than the ${formatPesoTrim(p.saved)} already saved.`

  if (lockedNow.value && !useLock.value) out.lock = `This pocket is locked until ${formatLongDate(p.lockUntil!)}. The lock cannot be removed early.`
  else if (useLock.value && !lockUntil.value) out.lock = 'Pick a lock date, or switch the lock off.'
  else if (useLock.value && lockUntil.value < minDate.value)
    out.lock = lockedNow.value ? `Pick ${formatLongDate(p.lockUntil!)} or a later date.` : 'Pick a date after today.'
  return out
})

const changed = computed(() => {
  const p = pocket.value
  if (!p) return false
  return cleanName.value !== p.name || target.value !== p.target || newLock.value !== p.lockUntil
})
const hasErrors = computed(() => !!(errors.value.name || errors.value.target || errors.value.lock))

const nameInput = ref<HTMLInputElement | null>(null)
const targetInput = ref<HTMLInputElement | null>(null)
const lockInput = ref<HTMLInputElement | null>(null)

function onTargetInput(e: Event) {
  const el = e.target as HTMLInputElement
  targetText.value = formatAmountText(el.value)
  el.value = targetText.value
}

async function onSubmit() {
  submitted.value = true
  formError.value = ''
  if (!pocket.value) return
  if (hasErrors.value) {
    await nextTick()
    if (errors.value.name) nameInput.value?.focus()
    else if (errors.value.target) targetInput.value?.focus()
    else lockInput.value?.focus()
    return
  }
  if (!changed.value) {
    emit('close')
    return
  }
  const result = account.updatePocket(pocket.value.id, { name: cleanName.value, target: target.value, lockUntil: newLock.value })
  if (!result.ok) {
    formError.value = result.message
    return
  }
  emit('close')
}

const show = (key: 'name' | 'target' | 'lock') => (submitted.value ? errors.value[key] : '')

const labelCls = 'block pl-[3px] text-[9px] font-semibold text-black/65 lg:text-xs'
const inputCls
  = 'mt-[6px] h-[42px] w-full rounded-[10px] border-[0.6px] border-[#808080]/30 bg-white px-[14px] text-[12px] text-[#0b153b] outline-none placeholder:text-[#4a5b73]/40 focus-visible:border-[#153a6e] focus-visible:ring-2 focus-visible:ring-[#153a6e]/30 aria-invalid:border-[#b3261e] lg:h-12 lg:text-sm'
const errorCls = 'mt-[4px] pl-[3px] text-[9px] font-medium text-[#b3261e] lg:text-xs'
</script>

<template>
  <form
    v-if="pocket"
    class="pb-[17px]"
    novalidate
    @submit.prevent="onSubmit"
  >
    <div class="flex items-center justify-between pl-[32px] pr-[12px] pt-[28px]">
      <h2 class="text-[15px] font-semibold text-[#0b153b]">
        Edit pocket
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

    <p class="mx-[33px] mt-[2px] text-[9px] text-[#4a5b73] lg:text-xs">
      {{ formatPesoTrim(pocket.saved) }} saved so far. Changes are added to your audit logs.
    </p>

    <div class="mx-[31px] mt-[16px] flex flex-col gap-[14px]">
      <div>
        <label
          for="edit-name"
          :class="labelCls"
        >Pocket name</label>
        <input
          id="edit-name"
          ref="nameInput"
          v-model="name"
          type="text"
          autocomplete="off"
          :maxlength="POCKET_NAME_MAX"
          :class="inputCls"
          :aria-invalid="!!(show('name') || errors.name.startsWith('You already'))"
          aria-describedby="edit-name-error"
        >
        <p
          id="edit-name-error"
          role="alert"
          :class="errorCls"
        >
          {{ show('name') || (errors.name.startsWith('You already') ? errors.name : '') }}
        </p>
      </div>

      <div>
        <label
          for="edit-target"
          :class="labelCls"
        >Target amount<span class="sr-only"> in pesos</span></label>
        <div class="relative">
          <span
            class="pointer-events-none absolute left-[14px] top-[calc(50%+3px)] -translate-y-1/2 text-[12px] font-semibold text-[#0b153b] lg:text-sm"
            aria-hidden="true"
          >₱</span>
          <input
            id="edit-target"
            ref="targetInput"
            :value="targetText"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            maxlength="14"
            :class="[inputCls, 'pl-[28px]']"
            :aria-invalid="!!show('target')"
            aria-describedby="edit-target-error"
            @input="onTargetInput"
          >
        </div>
        <p
          id="edit-target-error"
          role="alert"
          :class="errorCls"
        >
          {{ show('target') }}
        </p>
      </div>

      <fieldset>
        <legend :class="labelCls">
          Lock
        </legend>
        <div class="mt-[6px] flex items-center justify-between gap-3 rounded-[10px] bg-[#c9d6e5]/45 px-[14px] py-[9px]">
          <span class="text-[10px] text-[#0b153b] lg:text-sm">
            No withdrawals until a date
            <span
              v-if="lockedNow"
              class="block text-[8px] text-[#6b4300] lg:text-xs"
            >Locked now: the date can only move later.</span>
          </span>
          <UiToggleSwitch
            v-model="useLock"
            label="No withdrawals until a date"
          />
        </div>
        <template v-if="useLock">
          <label
            for="edit-lock"
            class="sr-only"
          >Lock until</label>
          <input
            id="edit-lock"
            ref="lockInput"
            v-model="lockUntil"
            type="date"
            :min="minDate"
            :class="inputCls"
            :aria-invalid="!!show('lock')"
            aria-describedby="edit-lock-error"
          >
        </template>
        <p
          id="edit-lock-error"
          role="alert"
          :class="errorCls"
        >
          {{ show('lock') }}
        </p>
      </fieldset>
    </div>

    <UiFieldError
      v-if="formError"
      class="mx-[31px]"
    >
      {{ formError }}
    </UiFieldError>

    <div class="mt-[14px] px-[58px]">
      <button
        type="submit"
        class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] px-2 text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99]"
      >
        {{ changed ? 'Save changes' : 'Done' }}
      </button>
    </div>
  </form>
</template>
