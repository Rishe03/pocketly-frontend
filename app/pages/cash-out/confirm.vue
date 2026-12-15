<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

definePageMeta({
  layout: 'focus',
  // Nothing to confirm: start from the beginning
  middleware: () => {
    const d = useCashOutDraft().value
    if (!d.sourceId || d.amount <= 0) return navigateTo('/cash-out')
    if (!d.otpVerified) return navigateTo('/cash-out/verify') // the one-time code comes first
  }
})

const account = useAccountStore()
const { draft, title, fee, viaName } = useCashOutMode()
const { run, locked, statusText } = useMpinCheck()

const needsMpin = computed(() => account.requireMpin)
const busy = ref(false)

const sourceName = computed(() =>
  draft.value.sourceId === 'main' ? 'Main Balance' : (account.getPocket(draft.value.sourceId)?.name ?? '')
)
const rows = computed(() => [
  { label: 'From', value: sourceName.value },
  { label: 'Via', value: viaName.value },
  ...(draft.value.bankId
    ? [
        { label: 'Recipient', value: draft.value.accountName },
        { label: 'Account no.', value: draft.value.accountNo }
      ]
    : []),
  { label: 'Amount', value: formatPesoExact(draft.value.amount) },
  { label: 'Fee', value: fee.value > 0 ? formatPesoExact(fee.value) : 'Free' },
  { label: 'Total', value: formatPesoExact(roundPeso(draft.value.amount + fee.value)) }
])

// The MPIN (when asked for) and the single-use OTP token go to the server inside the cash-out request itself
async function submit(mpin?: string) {
  busy.value = true
  const d = draft.value
  const result = await run(() => account.requestCashOut({
    sourceId: d.sourceId,
    amount: d.amount,
    mpin,
    verificationToken: d.otpToken || undefined,
    bank: d.bankId ? { bankId: d.bankId, accountNo: d.accountNo, accountName: d.accountName } : undefined
  }))
  if (!result) {
    reset()
    busy.value = false
    return
  }
  draft.value = emptyCashOutDraft()
  await navigateTo(`/cash-out/${encodeURIComponent(result.reference)}`)
}

async function confirmWithoutMpin() {
  if (busy.value) return
  await submit()
}

const { pin, pressed, addDigit, deleteDigit, reset } = usePinInput({
  disabled: () => busy.value || locked.value || !needsMpin.value,
  onComplete: entered => submit(entered)
})
</script>

<template>
  <div class="flex flex-1 flex-col">
    <div class="pt-3">
      <FeaturesScreenHeader
        :title="title"
        back-to="/cash-out/amount"
        back-label="Back to the amount"
      >
        <span class="mr-2 text-[10px] font-medium text-[#123a63]">Step 4 of 4</span>
      </FeaturesScreenHeader>
    </div>

    <h1 class="mt-4.25 pl-5.25 text-[23px] font-bold text-[#0a0a0a]">
      {{ needsMpin ? 'Confirm with MPIN' : 'Confirm' }}
    </h1>
    <p class="-mt-px pl-5.25 pr-5.25 text-[14px] text-[#4a5b73]">
      {{ needsMpin ? 'Check the details, then enter your MPIN.' : 'Check the details, then confirm. MPIN is turned off in Settings.' }}
    </p>

    <UiSummaryCard
      :rows="rows"
      md
      :row-height="42"
      class="mt-7.25"
    />

    <template v-if="needsMpin">
      <FeaturesPinDots
        :filled="pin.length"
        :total="4"
        class="mt-6.25"
      />
      <p
        class="mt-3 min-h-4 px-7 text-center text-[10px] font-medium text-[#b3261e]"
        aria-live="assertive"
        aria-atomic="true"
      >
        {{ statusText }}
      </p>
      <div class="mt-auto px-8.75 pb-15.5 pt-4 lg:mt-8 lg:pb-0">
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
        class="mt-4 min-h-4 px-7 text-center text-[10px] font-medium text-[#b3261e]"
        aria-live="assertive"
      >
        {{ statusText }}
      </p>
      <div class="mt-auto px-14.5 pb-4.25 pt-8 lg:mt-8">
        <button
          type="button"
          :disabled="busy"
          class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99] disabled:opacity-60"
          @click="confirmWithoutMpin"
        >
          Confirm
        </button>
      </div>
    </template>
  </div>
</template>
