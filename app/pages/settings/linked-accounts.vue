<script setup lang="ts">
import { banks } from '~/mocks/banks'
import { useAuthStore } from '~/stores/auth'
import { useAccountStore } from '~/stores/account'

// Linked Accounts (no Figma frame; follows the Partner Banks list and Settings cards).
// Shows the partner banks this account can send to, and the details others need to send to you.
definePageMeta({ layout: 'focus' })

const auth = useAuthStore()
const account = useAccountStore()

const online = computed(() => banks.filter(b => b.online).length)
const bankTransfers = computed(() => account.transactions.filter(t => t.bankId !== undefined || t.icon === 'bank'))
const lastUsed = (name: string, id: string) =>
  bankTransfers.value.find(t => t.bankId === id || t.detail === name)
</script>

<template>
  <div class="flex flex-1 flex-col pb-10">
    <div class="pt-[12px]">
      <FeaturesScreenHeader
        title="Linked Accounts"
        back-to="/settings"
        back-label="Back to Settings"
      />
    </div>

    <!-- Receiving details -->
    <section
      aria-labelledby="my-account"
      class="mx-[22px] mt-[17px] rounded-[25px] bg-[linear-gradient(90deg,#0b1f3b_0%,#153a6e_74.519%,#2f5d8c_99.99%)] px-[22px] py-[16px] text-white shadow-[0_4px_5px_rgba(0,0,0,0.25)]"
    >
      <h2
        id="my-account"
        class="text-[10px] font-semibold text-white/80 lg:text-xs"
      >
        Your Pocketly account
      </h2>
      <dl class="mt-[6px] grid grid-cols-2 gap-[10px]">
        <div>
          <dt class="text-[8px] text-white/70 lg:text-xs">
            Account no.
          </dt>
          <dd class="text-[13px] font-bold lg:text-base">
            {{ accountNumber(auth.user?.mobile ?? '') }}
          </dd>
        </div>
        <div>
          <dt class="text-[8px] text-white/70 lg:text-xs">
            Mobile number
          </dt>
          <dd class="text-[13px] font-bold lg:text-base">
            {{ formatMobileFull(auth.user?.mobile ?? '') }}
          </dd>
        </div>
      </dl>
      <p class="mt-[8px] text-[8px] text-white/80 lg:text-xs">
        Other Pocketly users can send you money with your mobile number. It is free and instant.
      </p>
    </section>

    <h2 class="mt-[20px] pl-[36px] text-[11px] font-bold text-[#4a5b73] lg:text-xs">
      PARTNER BANKS
    </h2>
    <p class="mt-[2px] pl-[36px] pr-[30px] text-[9px] text-[#4a5b73] lg:text-xs">
      {{ online }} of {{ banks.length }} banks are online. Each bank transfer costs a ₱10 fee, taken from the same source.
    </p>

    <ul class="mx-[30px] mt-[10px] rounded-[20px] bg-white/70 px-[14px]">
      <li
        v-for="b in banks"
        :key="b.id"
        class="flex h-[56px] items-center gap-[12px] border-b border-[#d9dfe8] last:border-b-0"
      >
        <span
          class="grid h-[29px] w-[48px] shrink-0 place-items-center rounded-full text-[9px] font-bold"
          :class="b.online ? 'bg-[#dde7f2] text-[#0b153b]' : 'bg-[#dde7f2]/40 text-[#0b153b]/70'"
          aria-hidden="true"
        >
          {{ b.code }}
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-[10px] font-medium text-[#0a0a0a] lg:text-sm">
            {{ b.name }}
          </p>
          <p class="text-[9px] text-[#4a5b73] lg:text-xs">
            <template v-if="lastUsed(b.name, b.id)">
              Last used {{ formatDateTime(lastUsed(b.name, b.id)!.at) }}
            </template>
            <template v-else>
              Fee {{ formatPesoExact(b.fee) }} per transfer
            </template>
          </p>
        </div>
        <span
          class="flex h-[19px] items-center gap-[5px] rounded-[20px] px-[9px] text-[8px] font-bold"
          :class="b.online ? 'bg-[#e3f1ea] text-[#0f5132]' : 'bg-[#fdecea] text-[#7a1a12]'"
        >
          <span
            class="size-[6px] rounded-full"
            :class="b.online ? 'bg-[#36b517]' : 'bg-[#b3261e]'"
            aria-hidden="true"
          />
          {{ b.online ? 'Online' : 'Offline' }}
        </span>
      </li>
    </ul>

    <div class="mt-auto px-[58px] pb-[17px] pt-8 lg:mt-10">
      <NuxtLink
        to="/bank-transfer"
        class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] lg:h-12 lg:text-sm"
      >
        Make a bank transfer
      </NuxtLink>
    </div>
  </div>
</template>
