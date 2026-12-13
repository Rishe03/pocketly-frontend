<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useAccountStore } from '~/stores/account'

// Linked Accounts (no Figma frame; follows the Partner Banks list and Settings cards).
// Shows the partner banks this account can send to, and the details others need to send to you.
definePageMeta({ layout: 'focus' })

const auth = useAuthStore()
const account = useAccountStore()

const banks = computed(() => account.banks) // from the server, with each bank's online status
const online = computed(() => banks.value.filter(b => b.online).length)
const bankTransfers = computed(() => account.transactions.filter(t => t.bankId !== undefined || t.icon === 'bank'))
const lastUsed = (name: string, id: string) =>
  bankTransfers.value.find(t => t.bankId === id || t.detail === name)
</script>

<template>
  <div class="flex flex-1 flex-col pb-10">
    <div class="pt-3">
      <FeaturesScreenHeader
        title="Linked Accounts"
        back-to="/settings"
        back-label="Back to Settings"
      />
    </div>

    <!-- Receiving details -->
    <section
      aria-labelledby="my-account"
      class="mx-5.5 mt-4.25 rounded-[25px] bg-[linear-gradient(90deg,#0b1f3b_0%,#153a6e_74.519%,#2f5d8c_99.99%)] px-5.5 py-4 text-white shadow-[0_4px_5px_rgba(0,0,0,0.25)]"
    >
      <h2
        id="my-account"
        class="text-[10px] font-semibold text-white/80 lg:text-xs"
      >
        Your Pocketly account
      </h2>
      <dl class="mt-1.5 grid grid-cols-2 gap-2.5">
        <div>
          <dt class="text-[10px] text-white/70 lg:text-xs">
            Account no.
          </dt>
          <dd class="text-[13px] font-bold lg:text-base">
            {{ formatAccountNumber(account.accountNumber) }}
          </dd>
        </div>
        <div>
          <dt class="text-[10px] text-white/70 lg:text-xs">
            Mobile number
          </dt>
          <dd class="text-[13px] font-bold lg:text-base">
            {{ formatMobileFull(auth.user?.mobile ?? '') }}
          </dd>
        </div>
      </dl>
      <p class="mt-2 text-[10px] text-white/80 lg:text-xs">
        Other Pocketly users can send you money with your mobile number. It is free and instant.
      </p>
    </section>

    <h2 class="mt-5 pl-9 text-[11px] font-bold text-[#4a5b73] lg:text-xs">
      PARTNER BANKS
    </h2>
    <p class="mt-0.5 pl-9 pr-7.5 text-[10px] text-[#4a5b73] lg:text-xs">
      {{ online }} of {{ banks.length }} banks are online. Each bank transfer costs a ₱10 fee, taken from the same source.
    </p>

    <ul class="mx-7.5 mt-2.5 rounded-[20px] bg-white/70 px-3.5">
      <li
        v-for="b in banks"
        :key="b.id"
        class="flex h-14 items-center gap-3 border-b border-[#d9dfe8] last:border-b-0"
      >
        <span
          class="grid h-7.25 w-12 shrink-0 place-items-center rounded-full text-[10px] font-bold"
          :class="b.online ? 'bg-[#dde7f2] text-brand-900' : 'bg-[#dde7f2]/40 text-brand-900/70'"
          aria-hidden="true"
        >
          {{ b.code }}
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-[10px] font-medium text-[#0a0a0a] lg:text-sm">
            {{ b.name }}
          </p>
          <p class="text-[10px] text-[#4a5b73] lg:text-xs">
            <template v-if="lastUsed(b.name, b.id)">
              Last used {{ formatDateTime(lastUsed(b.name, b.id)!.at) }}
            </template>
            <template v-else>
              Fee {{ formatPesoExact(b.fee) }} per transfer
            </template>
          </p>
        </div>
        <span
          class="flex h-4.75 items-center gap-1.25 rounded-[20px] px-2.25 text-[10px] font-bold"
          :class="b.online ? 'bg-[#e3f1ea] text-[#0f5132]' : 'bg-[#fdecea] text-[#7a1a12]'"
        >
          <span
            class="size-1.5 rounded-full"
            :class="b.online ? 'bg-[#36b517]' : 'bg-[#b3261e]'"
            aria-hidden="true"
          />
          {{ b.online ? 'Online' : 'Offline' }}
        </span>
      </li>
    </ul>

    <div class="mt-auto px-14.5 pb-4.25 pt-8 lg:mt-10">
      <NuxtLink
        to="/bank-transfer"
        class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:h-12 lg:text-sm"
      >
        Make a bank transfer
      </NuxtLink>
    </div>
  </div>
</template>
