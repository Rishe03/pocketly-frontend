<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { useAuthStore } from '~/stores/auth'

// Shown instead of the app when the account is frozen or closed (middleware/auth.global.ts sends
// customers here). It asks the server again every 15 seconds, so an admin's change shows up on its own.
definePageMeta({ layout: 'focus' })
useHead({ title: 'Account status' })

const account = useAccountStore()
const auth = useAuthStore()

const POLL_MS = 15_000
const checking = ref(false)
const checkedAt = ref(nowISO())
const now = ref(Date.now())

const frozen = computed(() => account.status === 'frozen')
const until = computed(() => (frozen.value ? account.frozenUntil : null))
const left = computed(() => {
  void now.value // re-computed every tick
  return until.value ? msUntil(until.value) : null
})

async function check() {
  if (checking.value) return
  checking.value = true
  await account.checkStatus()
  checking.value = false
  checkedAt.value = nowISO()
  if (!account.blocked) {
    await account.refresh()
    await navigateTo('/', { replace: true })
  }
}

let poll: ReturnType<typeof setInterval> | undefined
let tick: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  poll = setInterval(check, POLL_MS)
  tick = setInterval(() => (now.value = Date.now()), 30_000)
})
onBeforeUnmount(() => {
  clearInterval(poll)
  clearInterval(tick)
})

// Frozen: what happened, what Pocketly is doing, when it ends
const steps = computed(() => [
  { title: 'Account frozen', text: 'Sending, cash-in, cash-out and pocket changes are paused. Your money stays in your account.', state: 'done' },
  { title: 'Being reviewed', text: 'Pocketly staff look into the account. Contact support to help them finish sooner.', state: 'current' },
  {
    title: 'Active again',
    text: until.value
      ? `${formatDateTime(until.value)}${left.value !== null && left.value > 0 ? `, in ${formatCountdown(left.value)}` : ''}`
      : 'When the review ends. No end date has been set yet.',
    state: 'next'
  }
])

const primaryCls
  = 'flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:h-12 lg:text-sm'
const secondaryCls
  = 'flex h-11.5 w-full items-center justify-center gap-2 rounded-[10px] border border-brand-900/20 bg-white text-[12px] font-bold text-brand-900 hover:bg-[#f4f7fb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60 lg:h-12 lg:text-sm'
</script>

<template>
  <div class="flex flex-1 flex-col px-5.5 pb-8 pt-10 lg:pt-4">
    <section
      class="flex flex-col items-center rounded-[25px] bg-white px-6 py-7 text-center"
      aria-labelledby="status-title"
    >
      <span
        class="grid size-16 place-items-center rounded-full"
        :class="frozen ? 'bg-[#dde7f2] text-[#123a63]' : 'bg-[#fde8e7] text-[#b3261e]'"
      >
        <UIcon
          :name="frozen ? 'i-lucide-snowflake' : 'i-lucide-ban'"
          class="size-8"
          aria-hidden="true"
        />
      </span>
      <h1
        id="status-title"
        class="mt-4 text-[20px] font-bold text-brand-900 lg:text-2xl"
      >
        {{ frozen ? 'Your account is frozen' : 'Your account is closed' }}
      </h1>
      <p class="mt-2 text-[11px] text-[#4a5b73] lg:text-sm">
        <template v-if="frozen">
          For your safety, Pocketly has paused this account for now. You cannot use the app until it is active again.
        </template>
        <template v-else>
          This account has been closed and can no longer be used. If you think this is a mistake, or money is still in it,
          contact support.
        </template>
      </p>
      <p
        v-if="auth.user"
        class="mt-3 rounded-[10px] bg-[#e4eaf2] px-3.5 py-2 text-[11px] text-brand-900 lg:text-sm"
      >
        {{ auth.user.name }}<template v-if="account.accountNumber">
          · {{ formatAccountNumber(account.accountNumber) }}
        </template>
      </p>
    </section>

    <!-- Frozen: timeline and countdown -->
    <section
      v-if="frozen"
      class="mt-3.5 rounded-[25px] bg-white px-5.5 py-5"
      aria-labelledby="timeline-title"
    >
      <h2
        id="timeline-title"
        class="text-[12px] font-bold text-brand-900 lg:text-sm"
      >
        When will it be active again?
      </h2>
      <p
        v-if="left !== null && left > 0"
        class="mt-1 text-[22px] font-bold text-brand-900"
      >
        {{ formatCountdown(left) }} <span class="text-[11px] font-medium text-[#4a5b73]">left</span>
      </p>
      <ol class="mt-3.5 flex flex-col gap-3.5">
        <li
          v-for="step in steps"
          :key="step.title"
          class="flex gap-3"
          :aria-current="step.state === 'current' ? 'step' : undefined"
        >
          <span
            class="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full"
            :class="step.state === 'done' ? 'bg-brand-900 text-white' : step.state === 'current' ? 'border-2 border-brand-900 bg-white' : 'border-2 border-[#c5d2e2] bg-white'"
            aria-hidden="true"
          >
            <UIcon
              v-if="step.state === 'done'"
              name="i-lucide-check"
              class="size-3"
            />
          </span>
          <span>
            <span class="block text-[11px] font-bold text-brand-900 lg:text-sm">{{ step.title }}</span>
            <span class="block text-[10px] text-[#4a5b73] lg:text-xs">{{ step.text }}</span>
          </span>
        </li>
      </ol>
    </section>

    <p
      class="mt-3 text-center text-[10px] text-[#4a5b73] lg:text-xs"
      role="status"
    >
      {{ checking ? 'Checking your account…' : `Checked at ${formatDateTime(checkedAt).split(', ')[1]}. We check again every 15 seconds.` }}
    </p>

    <div class="mt-auto flex flex-col gap-2.5 pt-8 lg:mt-8">
      <NuxtLink
        :to="{ path: '/support', query: { topic: 'account', back: '/account-status' } }"
        :class="primaryCls"
      >
        Contact Support
      </NuxtLink>
      <button
        type="button"
        :class="secondaryCls"
        :disabled="checking"
        @click="check"
      >
        <UIcon
          name="i-lucide-refresh-cw"
          class="size-4"
          :class="checking ? 'animate-spin motion-reduce:animate-none' : ''"
          aria-hidden="true"
        />
        Check again
      </button>
      <button
        type="button"
        class="mt-1 h-10 text-[12px] font-semibold text-[#4a5b73] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:text-sm"
        @click="auth.logout()"
      >
        Log out
      </button>
    </div>
  </div>
</template>
