<script setup lang="ts">
import { findMockUserByMobile } from '~/mocks/users'
import { useAccountStore } from '~/stores/account'

definePageMeta({
  layout: 'focus',
  // Nothing to confirm: start from the beginning
  middleware: () => {
    const d = useTransferDraft().value
    if (!d.toMobile || d.amount <= 0) return navigateTo('/transfer')
  }
})

const account = useAccountStore()
const draft = useTransferDraft()
const { check, locked, statusText } = useMpinCheck()

const needsMpin = computed(() => account.requireMpin)
const busy = ref(false)
const failMessage = ref('')
const shownMessage = computed(() => failMessage.value || statusText.value)

const recipient = computed(() => findMockUserByMobile(draft.value.toMobile))
const rows = computed(() => [
  { label: 'To', value: shortName(recipient.value?.name ?? '') },
  { label: 'Number', value: formatMobileFull(draft.value.toMobile) },
  { label: 'Amount', value: formatPesoExact(draft.value.amount) },
  { label: 'Fee', value: 'Free' },
  { label: 'Total', value: formatPesoExact(draft.value.amount) }
])

async function submit() {
  const result = account.sendTransfer(draft.value.toMobile, draft.value.amount)
  if (!result.ok) {
    failMessage.value = result.message
    reset()
    busy.value = false
    return
  }
  draft.value = { toMobile: '', amount: 0 }
  await navigateTo(`/transfer/${result.reference}`)
}

async function onComplete(entered: string) {
  busy.value = true
  failMessage.value = ''
  if (!(await check(entered))) {
    reset()
    busy.value = false
    return
  }
  await submit()
}

async function confirmWithoutMpin() {
  busy.value = true
  failMessage.value = ''
  await submit()
}

const { pin, pressed, addDigit, deleteDigit, reset } = usePinInput({
  disabled: () => busy.value || locked.value || !needsMpin.value,
  onComplete
})
</script>

<template>
  <div class="flex flex-1 flex-col">
    <div class="pt-[12px]">
      <FeaturesScreenHeader
        title="Transfer"
        back-to="/transfer/amount"
        back-label="Back to the amount"
      >
        <span class="mr-[8px] text-[10px] font-medium text-[#123a63]">Step 3 of 3</span>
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
        {{ shownMessage }}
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
        {{ failMessage }}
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
