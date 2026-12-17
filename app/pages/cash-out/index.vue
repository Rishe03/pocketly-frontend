<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { useCashOutMode } from '~/composables/useCashOutMode'

definePageMeta({ layout: 'focus' })

const route = useRoute()
const account = useAccountStore()
const { draft, bank, isBank, title } = useCashOutMode()

// Arriving from the Cash-out button clears an earlier bank choice; arriving from Partner Banks keeps it
if (route.query.via === 'bank') {
  // An offline bank cannot take transfers: choose another one
  if (!draft.value.bankId || bank.value?.online === false) await navigateTo('/bank-transfer')
} else {
  draft.value.bankId = ''
}

const sources = computed(() => [
  {
    id: 'main',
    name: 'Main Balance',
    sub: formatPesoExact(account.balance),
    disabled: account.balance < CASH_OUT_MIN
  },
  ...account.pockets.map((p) => {
    const locked = isPocketLocked(p)
    const percent = p.target > 0 ? Math.round((p.saved / p.target) * 100) : 0
    return {
      id: p.id,
      name: p.name,
      // Bank transfers can only come from Main Balance
      sub: isBank.value ? 'Main Balance only' : locked ? 'Locked' : `${formatPesoTrim(p.saved)} · ${percent}%`,
      disabled: isBank.value || locked || p.saved < CASH_OUT_MIN
    }
  })
])

// Bank transfers: who receives the money at the bank
const submitted = ref(false)
const accountNoError = computed(() => {
  const d = draft.value.accountNo.replace(/\s/g, '')
  if (!d) return 'Enter their bank account number.'
  if (!/^\d{6,20}$/.test(d)) return 'Use 6 to 20 digits, numbers only.'
  return ''
})
const accountNameError = computed(() => {
  const n = draft.value.accountName.trim()
  if (!n) return 'Enter the name on the bank account.'
  if (n.length < 2 || n.length > 80) return 'Use 2 to 80 characters.'
  return ''
})
const recipientOk = computed(() => !isBank.value || (!accountNoError.value && !accountNameError.value))

const option = computed(() =>
  bank.value
    ? {
        icon: 'i-lucide-landmark',
        title: 'Partner bank',
        text: `${bank.value.name}. A fee applies to every transfer.`,
        chip: formatPesoExact(bank.value.fee)
      }
    : {
        icon: 'i-lucide-store',
        title: 'Partner cashier',
        text: 'Get cash over the counter. A cashier confirms it.',
        chip: 'Free'
      }
)

// Start on the first source that can be used
if (!sources.value.some(s => s.id === draft.value.sourceId && !s.disabled)) {
  draft.value.sourceId = sources.value.find(s => !s.disabled)?.id ?? ''
}

async function onContinue() {
  submitted.value = true
  if (!draft.value.sourceId || !recipientOk.value) return
  draft.value.accountNo = draft.value.accountNo.replace(/\s/g, '')
  draft.value.accountName = draft.value.accountName.trim().replace(/\s+/g, ' ')
  await navigateTo('/cash-out/amount')
}

const fieldCls
  = 'mt-2 h-11.5 w-full rounded-[10px] border-[0.6px] border-[#808080]/30 bg-[#f3f6f9] px-3.75 text-[13px] font-medium text-brand-900 outline-none placeholder:text-brand-900/40 focus-visible:border-brand-700 focus-visible:ring-2 focus-visible:ring-brand-700/30 aria-invalid:border-[#b3261e]'
</script>

<template>
  <form
    class="flex flex-1 flex-col"
    @submit.prevent="onContinue"
  >
    <div class="pt-3">
      <FeaturesScreenHeader
        :title="title"
        :back-to="isBank ? '/bank-transfer' : '/'"
        :back-label="isBank ? 'Back to Partner Banks' : 'Back to Home'"
      >
        <span class="mr-2 text-[10px] font-medium text-[#123a63]">Step 1 of 4</span>
      </FeaturesScreenHeader>
    </div>

    <FeaturesReminderBanners />

    <h1 class="mt-3.5 pl-10.5 text-[23px] font-bold text-[#0a0a0a]">
      Take money out
    </h1>
    <p class="mt-1.25 pl-11 pr-8.75 text-[13px] text-[#123a63]">
      Choose where it comes from and how you want it.
    </p>

    <fieldset class="mt-4">
      <legend class="pl-10.25 text-[10px] font-semibold text-[#123a63]">
        Take money from
      </legend>
      <div class="mt-3.75 grid grid-cols-2 gap-x-4.25 gap-y-[14.5px] pl-8.25 pr-8.75">
        <label
          v-for="s in sources"
          :key="s.id"
          class="block h-14.5 cursor-pointer rounded-[15px] border-[1.5px] border-transparent bg-white pl-3 pt-2.25 has-checked:border-[#123a63] has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:ring-2 has-focus-visible:ring-brand-700/40"
        >
          <input
            v-model="draft.sourceId"
            type="radio"
            name="cashout-source"
            :value="s.id"
            :disabled="s.disabled"
            class="sr-only"
          >
          <span class="block truncate pr-2 text-[12px] font-bold text-[#0a0a0a]">{{ s.name }}</span>
          <span class="block text-[12px] text-[#4a5b73]">{{ s.sub }}</span>
        </label>
      </div>
    </fieldset>

    <p
      v-if="!draft.sourceId"
      role="alert"
      class="mx-8.25 mt-3 text-[10px] font-medium text-[#b3261e]"
    >
      You need at least {{ formatPesoTrim(CASH_OUT_MIN) }} in Main Balance or an unlocked pocket to continue.
    </p>

    <section
      v-if="isBank"
      aria-label="Recipient"
      class="mx-8.25 mt-5 rounded-[25px] bg-white px-4.5 py-4"
    >
      <label
        for="bank-account-no"
        class="block text-[10px] font-light text-[#123a63]"
      >Their account number at {{ bank?.name }}</label>
      <input
        id="bank-account-no"
        v-model="draft.accountNo"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        maxlength="24"
        placeholder="Account number"
        :class="fieldCls"
        :aria-invalid="submitted && !!accountNoError"
        aria-describedby="bank-account-no-error"
      >
      <p
        id="bank-account-no-error"
        role="alert"
        class="mt-1 min-h-3.5 text-[10px] font-medium text-[#b3261e]"
      >
        {{ submitted ? accountNoError : '' }}
      </p>
      <label
        for="bank-account-name"
        class="mt-1 block text-[10px] font-light text-[#123a63]"
      >Name on the account</label>
      <input
        id="bank-account-name"
        v-model="draft.accountName"
        type="text"
        autocomplete="off"
        maxlength="80"
        placeholder="Full name"
        :class="fieldCls"
        :aria-invalid="submitted && !!accountNameError"
        aria-describedby="bank-account-name-error"
      >
      <p
        id="bank-account-name-error"
        role="alert"
        class="mt-1 min-h-3.5 text-[10px] font-medium text-[#b3261e]"
      >
        {{ submitted ? accountNameError : '' }}
      </p>
    </section>

    <p class="mt-6 pl-9.25 text-[10px] font-semibold text-[#123a63]">
      Receive it via
    </p>
    <div
      class="mx-8.25 mt-5 flex min-h-20.5 items-center gap-6.5 rounded-[25px] border-[1.5px] border-[#123a63] bg-[#e4edf8] py-2.5 pl-3.5 pr-3.25"
    >
      <UIcon
        :name="option.icon"
        class="size-5.5 shrink-0 text-[#123a63]"
        aria-hidden="true"
      />
      <div class="min-w-0 flex-1">
        <p class="text-[14px] font-bold text-[#0a0a0a]">
          {{ option.title }}
        </p>
        <p class="text-[12px] text-[#4a5b73]">
          {{ option.text }}
        </p>
      </div>
      <span class="shrink-0 rounded-full bg-[#dde7f2] px-2.5 py-1 text-[10px] font-bold text-[#0b1f3b]">
        {{ option.chip }}
      </span>
    </div>

    <div class="mt-auto px-14.5 pb-4.25 pt-8 lg:mt-8">
      <button
        type="submit"
        :aria-disabled="!draft.sourceId || !recipientOk"
        class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        Continue
      </button>
    </div>
  </form>
</template>
