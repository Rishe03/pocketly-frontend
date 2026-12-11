<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { useCashOutMode } from '~/composables/useCashOutMode'

definePageMeta({ layout: 'focus' })

const route = useRoute()
const account = useAccountStore()
const { draft, bank, isBank, title } = useCashOutMode()

// Arriving from the Cash-out button clears an earlier bank choice; arriving from Partner Banks keeps it
if (route.query.via === 'bank') {
  if (!draft.value.bankId) await navigateTo('/bank-transfer')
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
      sub: locked ? 'Locked' : `${formatPesoTrim(p.saved)} · ${percent}%`,
      disabled: locked || p.saved < CASH_OUT_MIN
    }
  })
])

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
  if (!draft.value.sourceId) return
  await navigateTo('/cash-out/amount')
}
</script>

<template>
  <form
    class="flex flex-1 flex-col"
    @submit.prevent="onContinue"
  >
    <div class="pt-[12px]">
      <FeaturesScreenHeader
        :title="title"
        :back-to="isBank ? '/bank-transfer' : '/'"
        :back-label="isBank ? 'Back to Partner Banks' : 'Back to Home'"
      >
        <span class="mr-[8px] text-[10px] font-medium text-[#123a63]">Step 1 of 3</span>
      </FeaturesScreenHeader>
    </div>

    <h1 class="mt-[14px] pl-[42px] text-[23px] font-bold text-[#0a0a0a]">
      Take money out
    </h1>
    <p class="mt-[5px] pl-[44px] pr-[35px] text-[13px] text-[#123a63]">
      Choose where it comes from and how you want it.
    </p>

    <fieldset class="mt-[16px]">
      <legend class="pl-[41px] text-[10px] font-semibold text-[#123a63]">
        Take money from
      </legend>
      <div class="mt-[15px] grid grid-cols-2 gap-x-[17px] gap-y-[14.5px] pl-[33px] pr-[35px]">
        <label
          v-for="s in sources"
          :key="s.id"
          class="block h-[58px] cursor-pointer rounded-[15px] border-[1.5px] border-transparent bg-white pl-[12px] pt-[9px] has-checked:border-[#123a63] has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:ring-2 has-focus-visible:ring-[#153a6e]/40"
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
      class="mx-[33px] mt-[12px] text-[10px] font-medium text-[#b3261e]"
    >
      You need at least {{ formatPesoTrim(CASH_OUT_MIN) }} in Main Balance or an unlocked pocket to continue.
    </p>

    <p class="mt-[24px] pl-[37px] text-[10px] font-semibold text-[#123a63]">
      Receive it via
    </p>
    <div
      class="mx-[33px] mt-[20px] flex min-h-[82px] items-center gap-[26px] rounded-[25px] border-[1.5px] border-[#123a63] bg-[#e4edf8] py-[10px] pl-[14px] pr-[13px]"
    >
      <UIcon
        :name="option.icon"
        class="size-[22px] shrink-0 text-[#123a63]"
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
      <span class="shrink-0 rounded-full bg-[#dde7f2] px-[10px] py-[4px] text-[9px] font-bold text-[#0b1f3b]">
        {{ option.chip }}
      </span>
    </div>

    <div class="mt-auto px-[58px] pb-[17px] pt-8 lg:mt-8">
      <button
        type="submit"
        :aria-disabled="!draft.sourceId"
        class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99]"
      >
        Continue
      </button>
    </div>
  </form>
</template>
