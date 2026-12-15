<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { useSupportStore } from '~/stores/support'

const emit = defineEmits<{ close: [] }>()

// Customers cannot close their own account (only an admin can, after a check). This sheet sends a
// "close my account" support request, which admins see on /admin/support.
const account = useAccountStore()
const support = useSupportStore()

const REASON_MAX = 300

onMounted(() => {
  if (!support.loaded) support.load()
})

// Money and open requests to clear before the account is closed
const blockers = computed(() => {
  const list: string[] = []
  if (account.balance > 0) list.push(`Your Main Balance still has ${formatPesoExact(account.balance)}.`)
  if (account.totalSaved > 0) list.push(`Your pockets still hold ${formatPesoExact(account.totalSaved)}.`)
  if (account.transactions.some(t => t.status === 'pending')) list.push('You still have a pending request.')
  return list
})

const reason = ref('')
const understood = ref(false)
const tried = ref(false)
const sending = ref(false)
const error = ref('')
const unavailable = ref(false)
const sent = computed(() => support.openCloseRequest)

const reasonError = computed(() =>
  /\b\d{4,6}\b/.test(reason.value) && /mpin|pin|code/i.test(reason.value) ? 'Please do not include your MPIN or a code. We never need them.' : '')
const confirmError = computed(() => (tried.value && !understood.value ? 'Tick the box to confirm you understand.' : ''))

async function submit() {
  tried.value = true
  if (!understood.value || reasonError.value || sending.value) return
  sending.value = true
  error.value = ''
  const facts = blockers.value.length ? ` Still to clear: ${blockers.value.join(' ')}` : ''
  const result = await support.send({
    kind: 'close_account',
    topic: 'account',
    message: `Please close my account.${reason.value.trim() ? ` Reason: ${reason.value.trim()}` : ''}${facts}`
  })
  sending.value = false
  if (!result.ok) {
    error.value = result.message
    unavailable.value = !!result.unavailable
  }
}
</script>

<template>
  <div class="pb-6">
    <div class="flex items-center justify-between pl-8 pr-3 pt-7">
      <h2 class="text-[15px] font-semibold text-brand-900">
        Close my account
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

    <!-- Already asked -->
    <div
      v-if="sent"
      class="mx-8 mt-1 rounded-[15px] bg-[#e3f1ea] px-4 py-3.5 text-[11px] text-[#0f5132]"
      role="status"
    >
      <p class="font-bold">
        Close request sent
      </p>
      <p class="mt-0.5">
        Ticket <strong>{{ sent.ticket }}</strong>, {{ formatDateTime(sent.createdAt) }}. Pocketly support will contact you by SMS to finish
        closing your account.
      </p>
    </div>

    <form
      v-else
      novalidate
      @submit.prevent="submit"
    >
      <p class="px-8 text-[11px] text-[#4a5b73]">
        Pocketly support closes the account after a quick check. It closes your account for good and cannot be undone.
      </p>

      <ul
        v-if="blockers.length > 0"
        class="mx-8 mt-3.5 list-disc rounded-[15px] bg-[#fff4db] py-3 pl-7.5 pr-4 text-[10px] text-[#6b4300]"
      >
        <li
          v-for="b in blockers"
          :key="b"
        >
          {{ b }}
        </li>
        <li class="-ml-3.5 mt-1 list-none font-semibold">
          Withdraw everything first, or support will help you take it out before closing.
        </li>
      </ul>

      <div class="mx-8 mt-3.5">
        <label
          for="close-reason"
          class="block text-[10px] font-semibold text-black/60"
        >Why are you leaving? (optional)</label>
        <textarea
          id="close-reason"
          v-model="reason"
          rows="2"
          :maxlength="REASON_MAX"
          class="mt-1.5 w-full resize-none rounded-[10px] border-[0.6px] border-[#808080]/30 bg-white px-3.25 py-2 text-[11px] text-brand-900 outline-none focus-visible:border-brand-700 focus-visible:ring-2 focus-visible:ring-brand-700/30 aria-invalid:border-[#b3261e]"
          :aria-invalid="!!reasonError"
          aria-describedby="close-reason-error"
        />
        <p
          id="close-reason-error"
          role="alert"
          class="text-[10px] font-medium text-[#b3261e]"
        >
          {{ reasonError }}
        </p>
      </div>

      <label class="mx-8 mt-2 flex cursor-pointer items-start gap-2.5 text-[11px] text-brand-900">
        <input
          v-model="understood"
          type="checkbox"
          class="mt-0.5 size-4 shrink-0 accent-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          :aria-invalid="!!confirmError"
          aria-describedby="close-confirm-error"
        >
        I understand that a closed account cannot be opened again.
      </label>
      <p
        id="close-confirm-error"
        role="alert"
        class="mx-8 mt-0.5 pl-6.5 text-[10px] font-medium text-[#b3261e]"
      >
        {{ confirmError }}
      </p>

      <div
        v-if="error"
        role="alert"
        class="mx-8 mt-2 rounded-[10px] bg-[#fdecea] px-3.5 py-2.5 text-[11px] font-medium text-[#7a1a12]"
      >
        {{ error }}
        <NuxtLink
          v-if="unavailable"
          :to="{ path: '/support', query: { topic: 'account', back: '/settings' } }"
          class="mt-1 block font-bold underline focus-visible:outline-2 focus-visible:outline-brand-700"
        >
          Other ways to reach support
        </NuxtLink>
      </div>

      <div class="mt-4 px-14.5">
        <button
          type="submit"
          :disabled="sending"
          :aria-busy="sending"
          class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99] disabled:opacity-60"
        >
          {{ sending ? 'Sending…' : 'Send close request' }}
        </button>
      </div>
    </form>
  </div>
</template>
