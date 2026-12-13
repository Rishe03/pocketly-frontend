<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { shortName, formatAccountNumber } from '~/utils/names'
import { useTransferDraft } from '~/composables/useTransferDraft'

definePageMeta({ layout: 'focus' })

const NOTE_MAX = 140

const account = useAccountStore()
const draft = useTransferDraft()

const accountText = ref(formatAccountNumber(draft.value.toAccount))
const note = ref(draft.value.note)
const touched = ref(false)
const accountInput = ref<HTMLInputElement | null>(null)

const digits = computed(() => accountText.value.replace(/\D/g, ''))
// The server checks that the account exists when the transfer is sent (there is no lookup)
const error = computed(() => {
  const d = digits.value
  if (d.length === 0) return touched.value ? 'Enter their account number.' : ''
  if (d.length !== 10) return touched.value || d.length > 10 ? 'Enter the 10-digit account number.' : ''
  if (d === account.accountNumber) return 'You cannot send money to your own account.'
  return ''
})
const ready = computed(() => digits.value.length === 10 && !error.value)

// People you sent money to before
const recents = computed(() => {
  const seen = new Set<string>()
  const list: { account: string, name: string, label: string }[] = []
  for (const t of account.transactions) {
    if (t.peerAccount && t.category === 'transfers' && t.sign === '-' && !seen.has(t.peerAccount)) {
      seen.add(t.peerAccount)
      const name = t.peerName ?? ''
      list.push({ account: t.peerAccount, name, label: name ? shortName(name) : formatAccountNumber(t.peerAccount) })
    }
    if (list.length === 4) break
  }
  return list
})

function onAccountInput(e: Event) {
  const el = e.target as HTMLInputElement
  accountText.value = formatAccountNumber(el.value.replace(/\D/g, '').slice(0, 10))
  el.value = accountText.value
}

function pickRecent(r: { account: string }) {
  accountText.value = formatAccountNumber(r.account)
  touched.value = true
}

async function onContinue() {
  touched.value = true
  if (!ready.value) {
    accountInput.value?.focus()
    return
  }
  const known = recents.value.find(r => r.account === digits.value)
  draft.value.toAccount = digits.value
  draft.value.toName = known?.name ?? ''
  draft.value.note = note.value.trim().slice(0, NOTE_MAX)
  await navigateTo('/transfer/amount')
}

const fieldCls
  = 'h-11.5 w-full rounded-[10px] border-[0.6px] border-[#808080]/30 bg-[#f3f6f9] px-3.75 text-[13px] font-medium text-brand-900 outline-none placeholder:text-brand-900/40 focus-visible:border-brand-700 focus-visible:ring-2 focus-visible:ring-brand-700/30 aria-invalid:border-[#b3261e]'
</script>

<template>
  <form
    class="flex flex-1 flex-col"
    novalidate
    @submit.prevent="onContinue"
  >
    <div class="pt-3">
      <FeaturesScreenHeader
        title="Transfer"
        back-to="/"
        back-label="Back to Home"
      >
        <span class="mr-2 text-[10px] font-medium text-[#123a63]">Step 1 of 3</span>
      </FeaturesScreenHeader>
    </div>

    <h1 class="mt-3.5 pl-10.5 pr-12.25 text-[23px] font-bold text-[#0a0a0a]">
      Who are you sending to?
    </h1>
    <p class="mt-1.25 pl-11 pr-7.5 text-[13px] text-[#123a63]">
      Enter their Pocketly account number. It is free.
    </p>

    <section class="mx-5.5 mt-7.5 rounded-[25px] bg-white px-5.5 py-5.5">
      <label
        for="transfer-account"
        class="block text-[10px] font-light text-[#123a63]"
      >Account number</label>
      <input
        id="transfer-account"
        ref="accountInput"
        :value="accountText"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        maxlength="12"
        placeholder="XXXX XXXX XX"
        :class="['mt-2.5', fieldCls]"
        :aria-invalid="!!error"
        aria-describedby="transfer-account-help transfer-error"
        @input="onAccountInput"
        @blur="touched = true"
      >
      <p
        id="transfer-account-help"
        class="mt-1.5 text-[10px] text-[#4a5b73]"
      >
        They can find it in Settings, under their name.
      </p>
      <p
        id="transfer-error"
        role="alert"
        class="mt-1.5 min-h-3.5 text-[10px] font-medium text-[#b3261e]"
      >
        {{ error }}
      </p>

      <label
        for="transfer-note"
        class="mt-2 block text-[10px] font-light text-[#123a63]"
      >Note (optional)</label>
      <input
        id="transfer-note"
        v-model="note"
        type="text"
        autocomplete="off"
        :maxlength="NOTE_MAX"
        placeholder="What is it for?"
        :class="['mt-2.5', fieldCls]"
      >
    </section>

    <section
      v-if="recents.length > 0"
      class="mt-5.5"
    >
      <h2 class="pl-9.25 text-[10px] font-semibold text-[#123a63]">
        Recent
      </h2>
      <ul class="mt-2.5 flex flex-wrap gap-2.5 px-8.25">
        <li
          v-for="r in recents"
          :key="r.account"
        >
          <button
            type="button"
            class="h-8 rounded-full bg-[#dde7f2] px-3.5 text-[11px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            @click="pickRecent(r)"
          >
            {{ r.label }}
          </button>
        </li>
      </ul>
    </section>

    <div class="mt-auto px-14.5 pb-4.25 pt-8 lg:mt-8">
      <button
        type="submit"
        :aria-disabled="!ready"
        class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99]"
      >
        Continue
      </button>
    </div>
  </form>
</template>
