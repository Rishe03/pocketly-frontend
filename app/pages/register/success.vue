<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useRegistrationStore } from '~/stores/registration'
import { useAccountStore } from '~/stores/account'
import { formatAccountNumber } from '~/utils/names'

definePageMeta({
  layout: 'auth',
  // The cap step must be done first
  middleware: () => {
    if (!useRegistrationStore().capDecided) return navigateTo('/register/spending-cap')
  }
})

const auth = useAuthStore()
const account = useAccountStore()
const registration = useRegistrationStore()

const capFormat = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

const firstName = computed(() => registration.fullName.trim().split(' ')[0] || 'there')

// The new account number, from the server (the account was created at the MPIN step)
const accountNo = computed(() => (account.accountNumber ? formatAccountNumber(account.accountNumber) : '…'))
onMounted(async () => {
  try {
    await account.load()
  } catch {
    // Shown as … here; Home loads it again
  }
})

const capText = computed(() =>
  registration.dailyCap === null ? 'No cap' : `₱${capFormat.format(registration.dailyCap)}`
)

const steps = computed(() => [
  {
    icon: 'i-lucide-download',
    title: 'Cash in your first money',
    text: 'Fund your Main Balance at a partner cashier',
    to: '/cash-in'
  },
  {
    icon: 'i-lucide-piggy-bank',
    title: 'Create your first goal packet',
    text: 'Such as tuition, laptop, emergency fund',
    to: '/pockets'
  },
  {
    icon: 'i-lucide-trending-up',
    title: 'Review your daily spending cap',
    text: registration.dailyCap === null ? 'Starts at ₱500' : `Currently ${capText.value}`,
    to: '/settings'
  }
])

const busy = ref(false)
const problem = ref('')

// The account and its session were created on the server at the MPIN step.
// Here the app shows the customer as logged in and saves the cap they chose.
async function goHome() {
  if (busy.value) return
  busy.value = true
  problem.value = ''
  auth.startSession({
    name: registration.fullName.trim().replace(/\s+/g, ' '),
    mobile: registration.mobile,
    role: 'customer'
  })
  const result = await account.changeDailyCap(registration.dailyCap)
  busy.value = false
  if (!result.ok) {
    problem.value = result.message
    return
  }
  registration.reset() // wipes the sign-up draft
  await navigateTo('/')
}
</script>

<template>
  <div
    class="relative flex min-h-dvh w-full flex-col overflow-hidden bg-[#0b1f3b] lg:my-12 lg:min-h-0 lg:max-w-115 lg:rounded-[30px]"
  >
    <header
      class="h-50.75 shrink-0 bg-[radial-gradient(ellipse_70%_80%_at_50%_10%,#2a4a73_0%,#0b1f3b_75%)] text-center"
    >
      <div class="flex items-center justify-center gap-0.5 pt-9">
        <img
          src="~/assets/icons/logo.svg"
          alt=""
          class="size-5"
        >
        <span class="text-[10px] font-semibold text-brand-50">POCKETLY.</span>
      </div>
      <h1 class="mt-3.75 text-[21px] font-bold text-brand-50 lg:text-2xl">
        Welcome, {{ firstName }}
      </h1>
      <p class="text-[10px] text-brand-50/80 lg:text-xs">
        Your account is ready.
      </p>
    </header>

    <div class="flex flex-1 flex-col rounded-t-[50px] bg-brand-50 px-5.5 pb-9.25 lg:pb-10">
      <!-- Balance card -->
      <section
        aria-label="Account summary"
        class="relative -mt-12.75 h-35 rounded-[25px] bg-[linear-gradient(90deg,#0b1f3b_0%,#153a6e_74.519%,#2f5d8c_99.99%)] px-7 pt-5.25 text-brand-50 shadow-[0_4px_5px_rgba(0,0,0,0.25)] backdrop-blur-[2px]"
      >
        <p class="text-[10px] font-medium text-brand-50/80 lg:text-xs">
          Main Balance
        </p>
        <p
          class="mt-1.75 text-[30px] font-bold leading-9"
          style="font-family: Inter, sans-serif"
        >
          ₱0.00
        </p>
        <div class="mt-1.75 flex justify-between pl-0.75 text-[10px] lg:text-xs">
          <div>
            <p class="font-medium text-brand-50/80">
              Account no.
            </p>
            <p class="mt-0.75 font-bold text-brand-50/80">
              {{ accountNo }}
            </p>
          </div>
          <div class="pr-2.25 text-center">
            <p class="font-medium text-brand-50/80">
              Daily Cap
            </p>
            <p class="mt-0.75 font-medium">
              {{ capText }}
            </p>
          </div>
        </div>
      </section>

      <!-- Status -->
      <dl class="mt-7.25 rounded-[25px] bg-white pl-6.5 pr-7.5 text-[10px] lg:text-xs">
        <div class="flex h-[38.5px] items-center justify-between border-b border-black/10">
          <dt class="font-medium text-black/50">
            Status
          </dt>
          <dd class="font-bold text-black">
            Active
          </dd>
        </div>
        <div class="flex h-[38.5px] items-center justify-between border-b border-black/10">
          <dt class="font-medium text-black/50">
            Daily spending cap
          </dt>
          <dd class="text-[10px] font-bold text-brand-900 lg:text-xs">
            ₱0.00
          </dd>
        </div>
        <div class="flex h-[38.5px] items-center justify-between">
          <dt class="font-medium text-black/50">
            Goal Packets
          </dt>
          <dd class="font-bold text-black">
            None yet
          </dd>
        </div>
      </dl>

      <!-- Get started -->
      <h2 class="mt-4.75 pl-3.5 text-[10px] font-bold text-brand-900/60 lg:text-xs">
        GET STARTED
      </h2>
      <ul class="mt-4.5 rounded-[25px] bg-white">
        <li
          v-for="step in steps"
          :key="step.title"
          class="border-b border-black/10 last:border-b-0"
        >
          <NuxtLink
            :to="step.to"
            class="flex items-center gap-5.25 py-[10.5px] pl-5 pr-6.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-700"
          >
            <span
              class="grid size-7.5 shrink-0 place-items-center rounded-[10px] bg-[#c9d6e5]/50 text-brand-900"
            >
              <UIcon
                :name="step.icon"
                class="size-3.75"
                aria-hidden="true"
              />
            </span>
            <span class="flex-1 text-[10px] text-black/80 lg:text-xs">
              <span class="block font-bold">{{ step.title }}</span>
              <span class="block">{{ step.text }}</span>
            </span>
            <UIcon
              name="i-lucide-chevron-right"
              class="size-4 text-brand-900/70"
              aria-hidden="true"
            />
          </NuxtLink>
        </li>
      </ul>

      <div class="mt-auto px-9 pt-6 lg:mt-10 lg:pt-0">
        <p
          class="mb-2 min-h-3.5 text-center text-[10px] font-medium text-[#b3261e]"
          role="alert"
        >
          {{ problem }}
        </p>
        <button
          type="button"
          :disabled="busy"
          :aria-busy="busy"
          class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99] lg:h-12 lg:text-sm"
          @click="goHome"
        >
          Go to Home
        </button>
      </div>
    </div>
  </div>
</template>
