<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useRegistrationStore } from '~/stores/registration'
import { useAccountStore } from '~/stores/account'

const account = useAccountStore()

definePageMeta({
  layout: 'auth',
  // The cap step must be done first
  middleware: () => {
    if (!useRegistrationStore().capDecided) return navigateTo('/register/spending-cap')
  }
})

const auth = useAuthStore()
const registration = useRegistrationStore()

const capFormat = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

const firstName = computed(() => registration.fullName.trim().split(' ')[0] || 'there')

// Simulated account number, built from the mobile number so it stays the same on this screen
const accountNo = computed(() => {
  const d = `48${registration.mobile.slice(-8)}`
  return `${d.slice(0, 4)} ${d.slice(4, 8)} ${d.slice(8)}`
})

const capText = computed(() =>
  registration.dailyCap === null ? 'No cap' : `₱${capFormat.format(registration.dailyCap)}`
)

const steps = computed(() => [
  {
    icon: 'i-lucide-download',
    title: 'Cash in your first money',
    text: 'Fund your Main Balance at a partner cashier',
    to: '/transfer'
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

async function goHome() {
  auth.startSession({
    name: registration.fullName.trim().replace(/\s+/g, ' '),
    mobile: registration.mobile,
    role: 'user'
  })
  account.setDailyCap(registration.dailyCap)
  account.setProfile({ email: registration.email, mpinUpdated: todayISO() })
  registration.reset() // wipes the sign-up draft
  await navigateTo('/')
  account.setProfile({ email: registration.email, mpinUpdated: todayISO() })
}
</script>

<template>
  <div
    class="relative flex min-h-dvh w-full flex-col overflow-hidden bg-[#0b1f3b] lg:my-12 lg:min-h-0 lg:max-w-[460px] lg:rounded-[30px]"
  >
    <header
      class="h-[203px] shrink-0 bg-[radial-gradient(ellipse_70%_80%_at_50%_10%,#2a4a73_0%,#0b1f3b_75%)] text-center"
    >
      <div class="flex items-center justify-center gap-[2px] pt-[36px]">
        <img
          src="~/assets/icons/logo.svg"
          alt=""
          class="size-[20px]"
        >
        <span class="text-[8px] font-semibold text-[#f2f5f8]">POCKETLY.</span>
      </div>
      <h1 class="mt-[15px] text-[21px] font-bold text-[#f2f5f8] lg:text-2xl">
        Welcome, {{ firstName }}
      </h1>
      <p class="text-[10px] text-[#f2f5f8]/80 lg:text-xs">
        Your account is ready.
      </p>
    </header>

    <div class="flex flex-1 flex-col rounded-t-[50px] bg-[#f2f5f8] px-[22px] pb-[37px] lg:pb-10">
      <!-- Balance card -->
      <section
        aria-label="Account summary"
        class="relative -mt-[51px] h-[140px] rounded-[25px] bg-[linear-gradient(90deg,#0b1f3b_0%,#153a6e_74.519%,#2f5d8c_99.99%)] px-[28px] pt-[21px] text-[#f2f5f8] shadow-[0_4px_5px_rgba(0,0,0,0.25)] backdrop-blur-[2px]"
      >
        <p class="text-[10px] font-medium text-[#f2f5f8]/80 lg:text-xs">
          Main Balance
        </p>
        <p
          class="mt-[7px] text-[30px] font-bold leading-[36px]"
          style="font-family: Inter, sans-serif"
        >
          ₱0.00
        </p>
        <div class="mt-[7px] flex justify-between pl-[3px] text-[10px] lg:text-xs">
          <div>
            <p class="font-medium text-[#f2f5f8]/80">
              Account no.
            </p>
            <p class="mt-[3px] font-bold text-[#f2f5f8]/80">
              {{ accountNo }}
            </p>
          </div>
          <div class="pr-[9px] text-center">
            <p class="font-medium text-[#f2f5f8]/80">
              Daily Cap
            </p>
            <p class="mt-[3px] font-medium">
              {{ capText }}
            </p>
          </div>
        </div>
      </section>

      <!-- Status -->
      <dl class="mt-[29px] rounded-[25px] bg-white pl-[26px] pr-[30px] text-[9px] lg:text-xs">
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
          <dd class="text-[10px] font-bold text-[#0b153b] lg:text-xs">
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
      <h2 class="mt-[19px] pl-[14px] text-[10px] font-bold text-[#0b153b]/60 lg:text-xs">
        GET STARTED
      </h2>
      <ul class="mt-[18px] rounded-[25px] bg-white">
        <li
          v-for="step in steps"
          :key="step.title"
          class="border-b border-black/10 last:border-b-0"
        >
          <NuxtLink
            :to="step.to"
            class="flex items-center gap-[21px] py-[10.5px] pl-[20px] pr-[26px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#153a6e]"
          >
            <span
              class="grid size-[30px] shrink-0 place-items-center rounded-[10px] bg-[#c9d6e5]/50 text-[#0b153b]"
            >
              <UIcon
                :name="step.icon"
                class="size-[15px]"
                aria-hidden="true"
              />
            </span>
            <span class="flex-1 text-[9px] text-black/80 lg:text-xs">
              <span class="block font-bold">{{ step.title }}</span>
              <span class="block">{{ step.text }}</span>
            </span>
            <UIcon
              name="i-lucide-chevron-right"
              class="size-4 text-[#0b153b]/70"
              aria-hidden="true"
            />
          </NuxtLink>
        </li>
      </ul>

      <div class="mt-auto px-[36px] pt-6 lg:mt-10 lg:pt-0">
        <button
          type="button"
          class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99] lg:h-12 lg:text-sm"
          @click="goHome"
        >
          Go to Home
        </button>
      </div>
    </div>
  </div>
</template>
