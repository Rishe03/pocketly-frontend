<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { useAuthStore } from '~/stores/auth'

const auth = useAuthStore()
const account = useAccountStore()

const closeOpen = ref(false)

const rows = computed(() => [
  { icon: 'i-lucide-user', title: 'Personal Information', text: 'Name, email, mobile, number', to: '/settings/personal' },
  { icon: 'i-lucide-lock', title: 'Change MPIN', text: 'Needs your current MPIN', to: '/settings/change-mpin' },
  { icon: 'i-lucide-lock-keyhole', title: 'Forgot MPIN', text: 'Reset in person with your ID', to: '/forgot-mpin' },
  { icon: 'i-lucide-landmark', title: 'Linked Accounts', text: 'Partner banks for transfer', to: '/settings/linked-accounts' },
  { icon: 'i-lucide-bell', title: 'Notifications', text: 'Alerts and reminders', to: '/notifications' }
])

// Support and legal (Figma Profile 428:3165)
const supportRows = [
  { icon: 'i-lucide-life-buoy', title: 'Contact support', text: 'Hotline, email or send us a message', to: '/support' },
  { icon: 'i-lucide-file-text', title: 'Terms & Conditions', text: 'The rules for using Pocketly', to: '/terms' },
  { icon: 'i-lucide-shield', title: 'Security Policy', text: 'How we keep your money safe', to: '/security' }
]

// Daily spending cap (same editor as Insights)
const { capOn, capText, capMessage, capIsError, toggleCap, saveCap } = useCapEditor()

const iconCls = 'grid size-7.5 shrink-0 place-items-center rounded-[10px] bg-[#dde7f2]/70 text-[#4a5b73]'
const sectionCls = 'text-[11px] font-bold text-[#4a5b73] lg:text-xs'
</script>

<template>
  <div class="pb-10 lg:mx-auto lg:max-w-xl">
    <FeaturesScreenHeader
      title="Settings"
      back-to="/"
      back-label="Back to Home"
    />

    <!-- Profile -->
    <section
      aria-label="Your account"
      class="mx-5.5 mt-1.75 flex h-21.5 items-center rounded-[25px] bg-[linear-gradient(90deg,#0b1f3b_0%,#153a6e_43.269%,#2f5d8c_83.654%)] pl-4.5 pr-6.75 shadow-[0_4px_5px_rgba(0,0,0,0.25)] backdrop-blur-[2px]"
    >
      <span
        class="grid size-12.5 shrink-0 place-items-center rounded-full bg-white/20 text-[16px] font-bold text-brand-50"
        aria-hidden="true"
      >
        {{ (auth.user?.name ?? 'U').charAt(0) }}
      </span>
      <div class="ml-4.5 min-w-0 flex-1 text-[#d9d9d9]">
        <p class="truncate text-[14px] font-semibold">
          {{ auth.user?.name }}
        </p>
        <p class="text-[11px] font-semibold">
          Account no. {{ formatAccountNumber(account.accountNumber) }}
        </p>
      </div>
      <span class="rounded-[10px] bg-[#d9d9d9]/25 px-4 py-0.75 text-[10px] font-extrabold text-[#d9d9d9]">Active</span>
    </section>

    <!-- Account -->
    <h2 :class="[sectionCls, 'mt-3.75 pl-9']">
      ACCOUNT
    </h2>
    <ul class="mx-7.5 mt-0.75 rounded-[20px] bg-white/50 px-3.5">
      <li
        v-for="row in rows"
        :key="row.title"
        class="border-b border-[#d9dfe8] last:border-b-0"
      >
        <NuxtLink
          :to="row.to"
          class="flex h-12.5 items-center gap-3 text-[#4a5b73] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-700"
        >
          <span :class="iconCls"><UIcon
            :name="row.icon"
            class="size-3.75"
            aria-hidden="true"
          /></span>
          <span class="min-w-0 flex-1">
            <span class="block text-[10px] font-medium">{{ row.title }}</span>
            <span class="block truncate text-[10px]">{{ row.text }}</span>
          </span>
          <UIcon
            name="i-lucide-chevron-right"
            class="size-4 shrink-0"
            aria-hidden="true"
          />
        </NuxtLink>
      </li>
    </ul>

    <!-- Daily spending cap -->
    <h2
      id="cap"
      :class="[sectionCls, 'mt-3.25 scroll-mt-4 pl-10']"
    >
      DAILY SPENDING CAP
    </h2>
    <section class="mx-7.5 mt-1.5 rounded-[20px] bg-white/50 px-3.5 py-3.5">
      <div class="flex items-center gap-3 text-[#4a5b73]">
        <span :class="iconCls"><UIcon
          name="i-lucide-chart-line"
          class="size-3.75"
          aria-hidden="true"
        /></span>
        <span class="min-w-0 flex-1">
          <span class="block text-[10px] font-medium">Use a daily spending cap</span>
          <span class="block text-[10px]">{{ capOn ? `${formatPesoTrim(account.dailyCap ?? 0)} per day` : 'No cap for now' }}</span>
        </span>
        <UiToggleSwitch
          :model-value="capOn"
          label="Use a daily spending cap"
          @update:model-value="toggleCap"
        />
      </div>

      <div
        v-if="capOn"
        class="mt-3.25"
      >
        <label
          for="cap-amount"
          class="block pl-0 text-[10px] font-semibold text-[#4a5b73]"
        >My maximum per day</label>
        <div class="mx-3.25 mt-0.75">
          <UiAmountInput
            id="cap-amount"
            v-model="capText"
            size-class="h-8.5 text-[20px] leading-6.5"
            :aria-invalid="capIsError"
            aria-describedby="cap-note"
          />
        </div>
        <p
          id="cap-note"
          class="mx-3.25 mt-2 text-[10px] text-[#4a5b73] lg:text-xs"
        >
          Warns at 80%, blocks at 100%. Applies to Main Balance spending only.
        </p>
        <p
          role="status"
          class="mx-3.25 mt-1 min-h-3 text-[10px] font-medium"
          :class="capIsError ? 'text-[#b3261e]' : 'text-[#0f5132]'"
        >
          {{ capMessage }}
        </p>
        <button
          type="button"
          class="mx-auto mt-1.25 flex h-7.75 w-55.75 max-w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[10px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          @click="saveCap"
        >
          Save my cap
        </button>
      </div>
    </section>

    <!-- Withdrawals -->
    <h2 :class="[sectionCls, 'mt-3 pl-10']">
      WITHDRAWALS
    </h2>
    <section class="mx-7.5 mt-2.75 flex items-center gap-3 rounded-[20px] bg-white/50 px-3.5 py-2.75 text-[#4a5b73]">
      <span :class="iconCls"><UIcon
        name="i-lucide-lock"
        class="size-3.75"
        aria-hidden="true"
      /></span>
      <span class="min-w-0 flex-1">
        <span class="block text-[10px] font-medium">Ask for MPIN to withdraw</span>
        <span class="block text-[10px]">Needed for cash-out and transfers</span>
      </span>
      <UiToggleSwitch
        :model-value="account.requireMpin"
        label="Ask for MPIN to withdraw"
        @update:model-value="account.setRequireMpin"
      />
    </section>

    <!-- Support and legal -->
    <h2 :class="[sectionCls, 'mt-3 pl-10']">
      SUPPORT AND LEGAL
    </h2>
    <ul class="mx-7.5 mt-1.5 rounded-[20px] bg-white/50 px-3.5">
      <li
        v-for="row in supportRows"
        :key="row.title"
        class="border-b border-[#d9dfe8] last:border-b-0"
      >
        <NuxtLink
          :to="row.to"
          class="flex h-12.5 items-center gap-3 text-[#4a5b73] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-700"
        >
          <span :class="iconCls"><UIcon
            :name="row.icon"
            class="size-3.75"
            aria-hidden="true"
          /></span>
          <span class="min-w-0 flex-1">
            <span class="block text-[10px] font-medium">{{ row.title }}</span>
            <span class="block truncate text-[10px]">{{ row.text }}</span>
          </span>
          <UIcon
            name="i-lucide-chevron-right"
            class="size-4 shrink-0"
            aria-hidden="true"
          />
        </NuxtLink>
      </li>
    </ul>

    <div class="mt-6.5 flex flex-col items-center gap-3.5">
      <button
        type="button"
        class="text-[10px] font-bold text-[#4a5b73] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        @click="closeOpen = true"
      >
        Close my account
      </button>
      <!-- Not in Figma, but you still need a way to log out -->
      <button
        type="button"
        class="text-[10px] font-bold text-[#123a63] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        @click="auth.logout()"
      >
        Log out
      </button>
    </div>

    <UiBottomSheet
      v-model:open="closeOpen"
      label="Close my account"
    >
      <FeaturesCloseAccountForm @close="closeOpen = false" />
    </UiBottomSheet>
  </div>
</template>
