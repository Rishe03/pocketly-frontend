<script setup lang="ts">
import { findMockUserByMobile } from '~/mocks/users'
import { useAccountStore } from '~/stores/account'
import { useAuthStore } from '~/stores/auth'
import { shortName, formatMobileFull } from '~/utils/names'
import { useTransferDraft } from '~/composables/useTransferDraft'

definePageMeta({ layout: 'focus' })

const auth = useAuthStore()
const account = useAccountStore()
const { formatMobile, isValidMobile, digitsOnly } = useValidation()
const draft = useTransferDraft()

const mobileText = ref(draft.value.toMobile ? formatMobile(draft.value.toMobile) : '')
const touched = ref(false)
const mobileInput = ref<HTMLInputElement | null>(null)

const digits = computed(() => digitsOnly(mobileText.value))
const recipient = computed(() => {
  if (!isValidMobile(digits.value) || digits.value === auth.user?.mobile) return undefined
  const found = findMockUserByMobile(digits.value)
  return found && found.role === 'user' ? found : undefined
})
const error = computed(() => {
  const d = digits.value
  if (d.length === 0) return touched.value ? 'Enter their mobile number.' : ''
  if (!isValidMobile(d)) return touched.value || d.length >= 10 ? 'Enter a 10-digit mobile number starting with 9.' : ''
  if (d === auth.user?.mobile) return 'You cannot send money to yourself.'
  if (!recipient.value) return 'We could not find a Pocketly account with that number.'
  return ''
})

// People you sent money to before
const recents = computed(() => {
  const seen = new Set<string>()
  const list: { mobile: string, name: string }[] = []
  for (const t of account.transactions) {
    if (t.peerMobile && t.sign === '-' && !seen.has(t.peerMobile)) {
      seen.add(t.peerMobile)
      list.push({ mobile: t.peerMobile, name: shortName(t.peerName ?? '') })
    }
    if (list.length === 4) break
  }
  return list
})

function onMobileInput(e: Event) {
  const el = e.target as HTMLInputElement
  mobileText.value = formatMobile(el.value)
  el.value = mobileText.value
}

function pickRecent(mobile: string) {
  mobileText.value = formatMobile(mobile)
  touched.value = true
}

async function onContinue() {
  touched.value = true
  if (!recipient.value) {
    mobileInput.value?.focus()
    return
  }
  draft.value.toMobile = digits.value
  await navigateTo('/transfer/amount')
}
</script>

<template>
  <form
    class="flex flex-1 flex-col"
    novalidate
    @submit.prevent="onContinue"
  >
    <div class="pt-[12px]">
      <FeaturesScreenHeader
        title="Transfer"
        back-to="/"
        back-label="Back to Home"
      >
        <span class="mr-[8px] text-[10px] font-medium text-[#123a63]">Step 1 of 3</span>
      </FeaturesScreenHeader>
    </div>

    <h1 class="mt-[14px] pl-[42px] pr-[49px] text-[23px] font-bold text-[#0a0a0a]">
      Who are you sending to?
    </h1>
    <p class="mt-[5px] pl-[44px] text-[13px] text-[#123a63]">
      Enter their Pocketly mobile number. It is free.
    </p>

    <section class="mx-[22px] mt-[30px] rounded-[25px] bg-white px-[22px] py-[22px]">
      <label
        for="transfer-mobile"
        class="block text-[10px] font-light text-[#123a63]"
      >Mobile number</label>
      <div class="mt-[10px] flex gap-[14px]">
        <span
          aria-hidden="true"
          class="flex h-[46px] w-[59px] shrink-0 items-center justify-center rounded-[10px] border-[0.6px] border-[#808080]/30 bg-[#e2e9f0] text-[12px] font-medium text-[#0b153b]"
        >
          +63
        </span>
        <input
          id="transfer-mobile"
          ref="mobileInput"
          :value="mobileText"
          type="tel"
          inputmode="numeric"
          autocomplete="off"
          maxlength="12"
          placeholder="9XX XXX XXXX"
          class="h-[46px] min-w-0 flex-1 rounded-[10px] border-[0.6px] border-[#808080]/30 bg-[#f3f6f9] px-[15px] text-[13px] font-medium text-[#0b153b] outline-none placeholder:text-[#0b153b]/40 focus-visible:border-[#153a6e] focus-visible:ring-2 focus-visible:ring-[#153a6e]/30 aria-invalid:border-[#b3261e]"
          :aria-invalid="!!error"
          aria-describedby="transfer-error"
          @input="onMobileInput"
          @blur="touched = true"
        >
      </div>
      <p
        id="transfer-error"
        role="alert"
        class="mt-[8px] min-h-[14px] text-[9px] font-medium text-[#b3261e]"
      >
        {{ error }}
      </p>

      <div
        v-if="recipient"
        class="mt-[10px] flex items-center gap-[12px] rounded-[15px] bg-[#e4edf8] p-[12px]"
        role="status"
      >
        <span
          class="grid size-[40px] shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#0b1f3b,#2f5d8c)] text-[14px] font-bold text-white"
          aria-hidden="true"
        >
          {{ recipient.name.charAt(0) }}
        </span>
        <div class="min-w-0">
          <p class="truncate text-[12px] font-bold text-[#0a0a0a]">
            {{ shortName(recipient.name) }}
          </p>
          <p class="text-[10px] text-[#4a5b73]">
            Pocketly user · {{ formatMobileFull(recipient.mobile) }}
          </p>
        </div>
      </div>
    </section>

    <section
      v-if="recents.length > 0"
      class="mt-[22px]"
    >
      <h2 class="pl-[37px] text-[10px] font-semibold text-[#123a63]">
        Recent
      </h2>
      <ul class="mt-[10px] flex flex-wrap gap-[10px] px-[33px]">
        <li
          v-for="r in recents"
          :key="r.mobile"
        >
          <button
            type="button"
            class="h-[32px] rounded-full bg-[#dde7f2] px-[14px] text-[11px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
            @click="pickRecent(r.mobile)"
          >
            {{ r.name }}
          </button>
        </li>
      </ul>
    </section>

    <div class="mt-auto px-[58px] pb-[17px] pt-8 lg:mt-8">
      <button
        type="submit"
        :aria-disabled="!recipient"
        class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99]"
      >
        Continue
      </button>
    </div>
  </form>
</template>
