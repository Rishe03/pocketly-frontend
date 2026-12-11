<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { useAuthStore } from '~/stores/auth'
import { findMockUser } from '~/mocks/users'

definePageMeta({
  layout: 'focus',
  // Nothing to confirm: start from the beginning
  middleware: () => {
    const d = useCashOutDraft().value
    if (!d.sourceId || d.amount <= 0) return navigateTo('/cash-out')
  }
})

const MAX_TRIES = 3
const LOCK_SECONDS = 30

const auth = useAuthStore()
const account = useAccountStore()
const { draft, title, fee, viaName } = useCashOutMode()

const needsMpin = computed(() => account.requireMpin)
const busy = ref(false)
const attempts = ref(0)
const lockLeft = ref(0)
const message = ref('')
const locked = computed(() => lockLeft.value > 0)
const statusText = computed(() =>
  locked.value ? `Too many attempts. Try again in ${lockLeft.value} seconds.` : message.value
)

const sourceName = computed(() =>
  draft.value.sourceId === 'main' ? 'Main Balance' : (account.getPocket(draft.value.sourceId)?.name ?? '')
)
const rows = computed(() => [
  { label: 'From', value: sourceName.value },
  { label: 'Via', value: viaName.value },
  { label: 'Amount', value: formatPesoExact(draft.value.amount) },
  { label: 'Fee', value: fee.value > 0 ? formatPesoExact(fee.value) : 'Free' },
  { label: 'Total', value: formatPesoExact(roundPeso(draft.value.amount + fee.value)) }
])

async function submit() {
  const result = account.requestCashOut({
    sourceId: draft.value.sourceId,
    amount: draft.value.amount,
    bankId: draft.value.bankId || undefined
  })
  if (!result.ok) {
    message.value = result.message
    reset()
    busy.value = false
    return
  }
  draft.value = { sourceId: '', amount: 0, bankId: '' }
  await navigateTo(`/cash-out/${result.reference}`)
}

async function onComplete(entered: string) {
  busy.value = true
  await new Promise(resolve => setTimeout(resolve, 400)) // pretend to check with a server
  // The MPIN is only compared here. It is never stored or put in the draft.
  if (!findMockUser(auth.user?.mobile ?? '', entered)) {
    attempts.value++
    reset()
    busy.value = false
    if (attempts.value >= MAX_TRIES) {
      attempts.value = 0
      lockLeft.value = LOCK_SECONDS
      message.value = ''
    } else {
      message.value = 'Incorrect MPIN. Please try again.'
    }
    return
  }
  await submit()
}

async function confirmWithoutMpin() {
  busy.value = true
  await submit()
}

const { pin, pressed, addDigit, deleteDigit, reset } = usePinInput({
  disabled: () => busy.value || locked.value || !needsMpin.value,
  onComplete
})

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(() => {
    if (lockLeft.value > 0) lockLeft.value--
  }, 1000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="flex flex-1 flex-col">
    <div class="pt-[12px]">
      <FeaturesScreenHeader
        :title="title"
        back-to="/cash-out/amount"
        back-label="Back to the amount"
      >
        <span class="mr-[8px] text-[10px] font-medium text-[#123a63]">Step 2 of 3</span>
      </FeaturesScreenHeader>
    </div>

    <h1 class="mt-[17px] pl-[21px] text-[23px] font-bold text-[#0a0a0a]">
      {{ needsMpin ? 'Confirm with MPIN' : 'Confirm' }}
    </h1>
    <p class="-mt-px pl-[21px] pr-[21px] text-[14px] text-[#4a5b73]">
      {{ needsMpin ? 'Check the details, then enter your MPIN.' : 'Check the details, then confirm. MPIN is turned off in Settings.' }}
    </p>

    <UiSummaryCard
      :rows="rows"
      md
      :row-height="42"
      class="mt-[29px]"
    />

    <template v-if="needsMpin">
      <FeaturesPinDots
        :filled="pin.length"
        :total="4"
        class="mt-[25px]"
      />
      <p
        class="mt-[12px] min-h-[16px] px-[28px] text-center text-[9px] font-medium text-[#b3261e]"
        aria-live="assertive"
        aria-atomic="true"
      >
        {{ statusText }}
      </p>
      <div class="mt-auto px-[35px] pb-[62px] pt-4 lg:mt-8 lg:pb-0">
        <FeaturesPinKeypad
          :disabled="busy || locked"
          :pressed="pressed"
          @digit="addDigit"
          @delete="deleteDigit"
        />
      </div>
    </template>
    <template v-else>
      <p
        class="mt-[16px] min-h-[16px] px-[28px] text-center text-[9px] font-medium text-[#b3261e]"
        aria-live="assertive"
      >
        {{ message }}
      </p>
      <div class="mt-auto px-[58px] pb-[17px] pt-8 lg:mt-8">
        <button
          type="button"
          :disabled="busy"
          class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99] disabled:opacity-60"
          @click="confirmWithoutMpin"
        >
          Confirm
        </button>
      </div>
    </template>
  </div>
</template>
